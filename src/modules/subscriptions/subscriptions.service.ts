import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import {
  UserSubscription,
  SubscriptionStatus,
  SubscriptionSource,
} from './models/user-subscription.model';
import { Plan } from '../plans/models/plan.model';
import {
  PlanFeature,
  PlanFeaturePeriod,
  PlanFeatureValueType,
} from '../plans/models/plan-feature.model';
import { PlansService } from '../plans/plans.service';
import { UsageService } from '../usage/usage.service';
import { UsagePeriodType } from '../usage/models/usage-counter.model';
import { TeamAccessService } from '../teams/team-access.service';
import {
  PLANS_NOT_BELOW_MEMBER_PLAN,
  TEAM_ACTIVITY_FEATURES,
  TEAM_MEMBER_PLAN,
  TEAM_MEMBERS_FEATURE,
} from '../teams/team.constants';
import { TeamMember } from '../teams/models/team-member.model';
import { EntitlementReason, EntitlementResult } from './entitlement.types';
import { SubscriptionDeniedException } from './exceptions/subscription-denied.exception';

export interface AssignPlanOptions {
  /** Optional billing/period window for the new subscription; omit for an open-ended assignment (e.g. Free, or an admin grant with no expiry). */
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
}

export interface CheckLimitOptions {
  /**
   * Current count for a standing-cap resource limit (valueType = LIMIT,
   * period = null), e.g. "how many templates does this user already have".
   * Callers own their own resource counting - SubscriptionsService has no
   * idea what a "template" is. Ignored for period-based (daily/monthly)
   * limits, which are resolved from UsageService instead.
   */
  currentCount?: number;
}

const emptyResult = (
  featureKey: string,
  reason: EntitlementReason,
): EntitlementResult => ({
  allowed: false,
  featureKey,
  reason,
  limit: null,
  used: null,
  remaining: null,
  period: null,
});

/**
 * Resolves and mutates which plan a user is on, and - the entitlement
 * engine - decides whether a user may use a given feature right now. This is
 * meant to be the single place any Rocket Listing module asks "can this user
 * do X", instead of hardcoding per-plan logic (`if (plan === 'FREE')`)
 * anywhere else in the codebase.
 */
@Injectable()
export class SubscriptionsService {
  constructor(
    @InjectModel(UserSubscription)
    private readonly subscriptionModel: typeof UserSubscription,
    private readonly plansService: PlansService,
    private readonly usageService: UsageService,
    private readonly teamAccess: TeamAccessService,
  ) {}

  private readonly logger = new Logger(SubscriptionsService.name);

  /**
   * The user's single current ACTIVE subscription row, if any. A paid
   * subscription whose currentPeriodEnd has passed is lapsed here, lazily:
   * it is marked expired and the user is dropped back to Free, so every
   * entitlement check (which all resolve through this method) sees the
   * lapse without needing a scheduled job.
   */
  async getCurrentSubscription(
    userId: string,
  ): Promise<UserSubscription | null> {
    const current = await this.subscriptionModel.findOne({
      where: { userId, status: SubscriptionStatus.ACTIVE },
      include: [{ model: Plan, include: [PlanFeature] }],
    });

    if (
      current?.currentPeriodEnd &&
      current.currentPeriodEnd.getTime() <= Date.now()
    ) {
      await this.lapseToFree(userId);
      return this.subscriptionModel.findOne({
        where: { userId, status: SubscriptionStatus.ACTIVE },
        include: [{ model: Plan, include: [PlanFeature] }],
      });
    }

    return current;
  }

  /**
   * Expires a lapsed paid subscription and drops the user to Free in one
   * transaction. The row is locked and re-checked, so when several requests
   * from the same user notice the lapse at once only the first acts - the
   * rest see it already handled (or renewed) and do nothing.
   */
  private async lapseToFree(userId: string): Promise<void> {
    const free = await this.plansService.findByCode('FREE');
    if (!free) {
      throw new NotFoundException('Plan FREE not found');
    }
    await this.subscriptionModel.sequelize!.transaction(async (transaction) => {
      const current = await this.subscriptionModel.findOne({
        where: { userId, status: SubscriptionStatus.ACTIVE },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (
        !current?.currentPeriodEnd ||
        current.currentPeriodEnd.getTime() > Date.now()
      ) {
        return;
      }
      await current.update(
        { status: SubscriptionStatus.EXPIRED },
        { transaction },
      );
      await this.subscriptionModel.create(
        {
          userId,
          planId: free.planId,
          status: SubscriptionStatus.ACTIVE,
          startedAt: new Date(),
          currentPeriodStart: null,
          currentPeriodEnd: null,
          cancelAtPeriodEnd: false,
          source: SubscriptionSource.SYSTEM,
        },
        { transaction },
      );
    });
  }

  /**
   * Renewal of the SAME plan: pushes currentPeriodEnd out on the existing
   * active row instead of closing and re-creating it (no new history row).
   */
  async extendCurrentPeriod(
    userId: string,
    currentPeriodEnd: Date,
  ): Promise<UserSubscription> {
    const current = await this.subscriptionModel.findOne({
      where: { userId, status: SubscriptionStatus.ACTIVE },
    });
    if (!current) {
      throw new NotFoundException('No active subscription to extend');
    }
    return current.update({ currentPeriodEnd });
  }

  /** The plan (with its features) the user has right now: their own, or Max through a team. */
  async getCurrentPlan(userId: string): Promise<Plan | null> {
    return (await this.getEffectivePlan(userId)).plan;
  }

  /**
   * The user's own plan, unless they are in the team of an owner whose plan includes teams and their own plan is
   * below Max: then it is Max, and `viaTeam` is that membership. Worked out on every call and never stored, so it
   * ends by itself when they leave, are removed, or the owner's plan lapses - and billing, which reads
   * getCurrentSubscription, only ever sees what the user bought themselves.
   */
  async getEffectivePlan(userId: string): Promise<{
    subscription: UserSubscription | null;
    plan: Plan | null;
    viaTeam: TeamMember | null;
  }> {
    const subscription = await this.getCurrentSubscription(userId);
    const own = { subscription, plan: subscription?.plan ?? null };
    if (own.plan && PLANS_NOT_BELOW_MEMBER_PLAN.includes(own.plan.code)) {
      return { ...own, viaTeam: null };
    }

    const membership = await this.teamAccess.findMembership(userId);
    if (!membership) return { ...own, viaTeam: null };
    const owner = await this.getCurrentSubscription(
      membership.team.ownerUserId,
    );
    const teams = owner?.plan?.features?.find(
      (f) => f.featureKey === TEAM_MEMBERS_FEATURE,
    );
    if (!teams || !(teams.isUnlimited || (teams.limitValue ?? 0) > 0)) {
      return { ...own, viaTeam: null };
    }
    const plan = await this.plansService.findByCode(TEAM_MEMBER_PLAN);
    return plan
      ? { subscription, plan, viaTeam: membership }
      : { ...own, viaTeam: null };
  }

  /** Seats taken in the user's own team, for the `team.members` limit on their plan page. */
  countTeamSeatsUsed(userId: string): Promise<number> {
    return this.teamAccess.countSeatsUsed(userId);
  }

  /** Full subscription history for a user, newest first. */
  async getHistory(userId: string): Promise<UserSubscription[]> {
    return this.subscriptionModel.findAll({
      where: { userId },
      include: [Plan],
      order: [['startedAt', 'DESC']],
    });
  }

  /**
   * Puts a user on the given plan: closes their current active subscription
   * (if any) and creates a new active one. Used both for the initial Free
   * grant and for admin-driven plan changes - the old row is kept, never
   * deleted, so plan history is preserved.
   */
  async assignPlan(
    userId: string,
    planCode: string,
    source: SubscriptionSource,
    options: AssignPlanOptions = {},
  ): Promise<UserSubscription> {
    const plan = await this.plansService.findByCode(planCode);
    if (!plan) {
      throw new NotFoundException(`Plan ${planCode} not found`);
    }

    return this.subscriptionModel.sequelize!.transaction(
      async (transaction) => {
        const now = new Date();
        const current = await this.subscriptionModel.findOne({
          where: { userId, status: SubscriptionStatus.ACTIVE },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        if (current) {
          await current.update(
            {
              status: SubscriptionStatus.CANCELLED,
              currentPeriodEnd: current.currentPeriodEnd ?? now,
            },
            { transaction },
          );
        }

        return this.subscriptionModel.create(
          {
            userId,
            planId: plan.planId,
            status: SubscriptionStatus.ACTIVE,
            startedAt: now,
            currentPeriodStart: options.currentPeriodStart ?? null,
            currentPeriodEnd: options.currentPeriodEnd ?? null,
            cancelAtPeriodEnd: false,
            source,
          },
          { transaction },
        );
      },
    );
  }

  /**
   * Ends the user's current active subscription without starting a
   * replacement, leaving them with no active plan.
   */
  async expireSubscription(userId: string): Promise<UserSubscription | null> {
    const current = await this.subscriptionModel.findOne({
      where: { userId, status: SubscriptionStatus.ACTIVE },
    });
    if (!current) {
      return null;
    }

    return current.update({
      status: SubscriptionStatus.EXPIRED,
      currentPeriodEnd: current.currentPeriodEnd ?? new Date(),
    });
  }

  /**
   * Called on first sign-in: gives a user with no subscription history at
   * all the Free plan. A no-op for anyone who already has one (including
   * someone whose only subscription has already lapsed), so it's safe to
   * call on every login.
   */
  async assignFreePlanIfMissing(userId: string): Promise<void> {
    const hasAnySubscription = await this.subscriptionModel.findOne({
      where: { userId },
    });
    if (hasAnySubscription) {
      return;
    }

    await this.assignPlan(userId, 'FREE', SubscriptionSource.SYSTEM);
  }

  /**
   * The plan feature row backing `featureKey` for a user's current plan, if
   * any. Resolved from the user's active subscription -> plan -> plan
   * features, always live from the database - never from anything the
   * client sends.
   */
  async getFeatureConfig(
    userId: string,
    featureKey: string,
  ): Promise<{ plan: Plan; feature: PlanFeature | null } | null> {
    const plan = await this.getCurrentPlan(userId);
    if (!plan) {
      return null;
    }
    const feature =
      plan.features?.find((f) => f.featureKey === featureKey) ?? null;
    return { plan, feature };
  }

  /**
   * Is this feature available to the user at all? Meant for boolean-style
   * gates (e.g. "marketplace.sync"). For LIMIT features this only answers
   * "is the feature switched on for this plan" (UNLIMITED, or ALLOWED
   * because a limit exists but hasn't been evaluated) - whether the user has
   * hit their limit is checkLimit's job, not this one.
   */
  async canUse(userId: string, featureKey: string): Promise<EntitlementResult> {
    const config = await this.getFeatureConfig(userId, featureKey);
    if (!config) {
      return emptyResult(featureKey, EntitlementReason.NO_ACTIVE_SUBSCRIPTION);
    }
    const { feature } = config;
    if (!feature) {
      return emptyResult(featureKey, EntitlementReason.FEATURE_NOT_CONFIGURED);
    }

    if (feature.valueType === PlanFeatureValueType.BOOLEAN) {
      const allowed = feature.boolValue === true;
      return {
        allowed,
        featureKey,
        reason: allowed
          ? EntitlementReason.ALLOWED
          : EntitlementReason.FEATURE_DISABLED,
        limit: null,
        used: null,
        remaining: null,
        period: null,
      };
    }

    // LIMIT feature: "can use" just means the feature exists on this plan.
    if (feature.isUnlimited) {
      return {
        allowed: true,
        featureKey,
        reason: EntitlementReason.UNLIMITED,
        limit: null,
        used: null,
        remaining: null,
        period: feature.period,
      };
    }
    return {
      allowed: true,
      featureKey,
      reason: EntitlementReason.ALLOWED,
      limit: feature.limitValue,
      used: null,
      remaining: null,
      period: feature.period,
    };
  }

  /**
   * Can the user consume one more unit of a LIMIT feature right now?
   * Combines the plan's configured limit with either:
   *  - a caller-supplied resource count (`options.currentCount`), for
   *    standing caps like "max 5 templates" that count existing rows, or
   *  - UsageService, for period-based limits like "50 listings/day".
   * A boolean feature is treated as having no numeric limit: LIMIT_REACHED
   * never applies to it, only FEATURE_DISABLED/ALLOWED.
   */
  async checkLimit(
    userId: string,
    featureKey: string,
    options: CheckLimitOptions = {},
  ): Promise<EntitlementResult> {
    const config = await this.getFeatureConfig(userId, featureKey);
    if (!config) {
      return emptyResult(featureKey, EntitlementReason.NO_ACTIVE_SUBSCRIPTION);
    }
    const { feature } = config;
    if (!feature) {
      return emptyResult(featureKey, EntitlementReason.FEATURE_NOT_CONFIGURED);
    }

    if (feature.valueType === PlanFeatureValueType.BOOLEAN) {
      const allowed = feature.boolValue === true;
      return {
        allowed,
        featureKey,
        reason: allowed
          ? EntitlementReason.ALLOWED
          : EntitlementReason.FEATURE_DISABLED,
        limit: null,
        used: null,
        remaining: null,
        period: null,
      };
    }

    if (feature.isUnlimited) {
      return {
        allowed: true,
        featureKey,
        reason: EntitlementReason.UNLIMITED,
        limit: null,
        used: null,
        remaining: null,
        period: feature.period,
      };
    }

    const limit = feature.limitValue ?? 0;
    const used = feature.period
      ? await this.usageService.getUsage(
          userId,
          featureKey,
          this.toUsagePeriodType(feature.period),
          this.usageService.currentPeriodKey(
            this.toUsagePeriodType(feature.period),
          ),
        )
      : (options.currentCount ?? 0);

    const remaining = Math.max(limit - used, 0);
    const allowed = used < limit;
    return {
      allowed,
      featureKey,
      reason: allowed
        ? EntitlementReason.ALLOWED
        : EntitlementReason.LIMIT_REACHED,
      limit,
      used,
      remaining,
      period: feature.period,
    };
  }

  /**
   * Records one unit of consumption for a period-based LIMIT feature (e.g.
   * "listing.create" at 50/day) after the protected operation has already
   * succeeded. A no-op for boolean features and for standing-cap resource
   * limits (period = null) - those are counted live from the resource table
   * itself, so there's nothing to increment here.
   */
  async recordUsage(userId: string, featureKey: string): Promise<void> {
    const config = await this.getFeatureConfig(userId, featureKey);
    const feature = config?.feature;
    if (
      !feature ||
      feature.valueType !== PlanFeatureValueType.LIMIT ||
      feature.isUnlimited ||
      !feature.period
    ) {
      await this.tallyTeamActivity(userId, featureKey);
      return;
    }
    // A daily limit is already counted per day below.
    if (feature.period !== PlanFeaturePeriod.DAILY) {
      await this.tallyTeamActivity(userId, featureKey);
    }

    const periodType = this.toUsagePeriodType(feature.period);
    const periodKey = this.usageService.currentPeriodKey(periodType);
    await this.usageService.incrementUsage(
      userId,
      featureKey,
      periodType,
      periodKey,
    );
  }

  /**
   * Takes one use of a LIMIT feature BEFORE paid work starts, so requests sent together cannot pass the limit. Throws
   * SubscriptionDeniedException (403) when the plan does not have the feature or none is left. Call `giveBack` when
   * the work fails and `done` when it succeeds.
   */
  async takeUse(
    userId: string,
    featureKey: string,
  ): Promise<{
    standing: EntitlementResult;
    done: () => Promise<void>;
    giveBack: () => Promise<void>;
  }> {
    const standing = await this.checkLimit(userId, featureKey);
    if (!standing.allowed) throw new SubscriptionDeniedException(standing);
    const done = () => this.tallyTeamActivity(userId, featureKey);
    // Unlimited: nothing to count against.
    if (standing.limit === null) {
      return { standing, done, giveBack: () => Promise.resolve() };
    }

    // A limit saved without a period would never be counted, so it is one total.
    const periodType = standing.period
      ? this.toUsagePeriodType(standing.period)
      : UsagePeriodType.LIFETIME;
    const periodKey = this.usageService.currentPeriodKey(periodType);
    const used = await this.usageService.takeUnderLimit(
      userId,
      featureKey,
      periodType,
      periodKey,
      standing.limit,
    );
    if (used === null) {
      throw new SubscriptionDeniedException({
        ...standing,
        allowed: false,
        reason: EntitlementReason.LIMIT_REACHED,
        used: standing.limit,
        remaining: 0,
      });
    }
    return {
      standing: {
        ...standing,
        used,
        remaining: Math.max(standing.limit - used, 0),
      },
      // A daily limit is already counted per day.
      done:
        periodType === UsagePeriodType.DAILY ? () => Promise.resolve() : done,
      giveBack: () =>
        this.usageService.giveBack(userId, featureKey, periodType, periodKey),
    };
  }

  /** Counts a team member's work per day, for their team's owner. Never fails the member's own action. */
  private async tallyTeamActivity(
    userId: string,
    featureKey: string,
  ): Promise<void> {
    if (!(featureKey in TEAM_ACTIVITY_FEATURES)) return;
    try {
      if (!(await this.teamAccess.isMember(userId))) return;
      await this.usageService.incrementUsage(
        userId,
        featureKey,
        UsagePeriodType.DAILY,
        this.usageService.currentPeriodKey(UsagePeriodType.DAILY),
      );
    } catch (error) {
      this.logger.warn(
        `team activity not counted: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private toUsagePeriodType(period: PlanFeaturePeriod): UsagePeriodType {
    return period === PlanFeaturePeriod.DAILY
      ? UsagePeriodType.DAILY
      : UsagePeriodType.MONTHLY;
  }
}
