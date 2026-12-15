import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { QueryTypes } from 'sequelize';
import {
  EntitlementReason,
  EntitlementResult,
} from '../subscriptions/entitlement.types';
import { SubscriptionDeniedException } from '../subscriptions/exceptions/subscription-denied.exception';
import { LISTING_SCORE_FEATURE } from '../subscriptions/listing-pro-features';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { CheckListingScoreDto } from './dto/check-listing-score.dto';
import { ListingScoreCheck } from './models/listing-score-check.model';

/** Reasons that mean the plan has no Listing Score at all (as opposed to this month's allowance being used up). */
const NOT_ON_PLAN = new Set<EntitlementReason>([
  EntitlementReason.FEATURE_DISABLED,
  EntitlementReason.FEATURE_NOT_CONFIGURED,
  EntitlementReason.NO_ACTIVE_SUBSCRIPTION,
]);

export type ListingScoreStanding = EntitlementResult & { counted: boolean };

@Injectable()
export class ListingScoreService {
  constructor(
    @InjectModel(ListingScoreCheck)
    private readonly checkModel: typeof ListingScoreCheck,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  /**
   * Records one check and returns where the user stands. The first check of a listing this month uses one of the
   * plan's allowance; checking it again only updates its scores. Throws SubscriptionDeniedException (403) when the
   * plan has no Listing Score (Free), or when a new listing would go over the month's allowance.
   */
  async check(
    userId: string,
    dto: CheckListingScoreDto,
    now: Date = new Date(),
  ): Promise<ListingScoreStanding> {
    const standing = await this.subscriptionsService.checkLimit(
      userId,
      LISTING_SCORE_FEATURE,
    );
    if (NOT_ON_PLAN.has(standing.reason)) {
      throw new SubscriptionDeniedException(standing);
    }

    const periodKey = now.toISOString().slice(0, 7);
    if (await this.recheck(userId, dto, periodKey)) {
      return { ...standing, allowed: true, counted: false };
    }

    if (!standing.allowed) throw new SubscriptionDeniedException(standing);
    if (!(await this.insert(userId, dto, periodKey))) {
      // Lost a race with the same listing's first check: that one counted it.
      await this.recheck(userId, dto, periodKey);
      return { ...standing, counted: false };
    }
    await this.subscriptionsService.recordUsage(userId, LISTING_SCORE_FEATURE);
    const after = await this.subscriptionsService.checkLimit(
      userId,
      LISTING_SCORE_FEATURE,
    );
    return { ...after, allowed: true, counted: true };
  }

  /** Updates this month's row for the listing, if there is one. True when it was there. */
  private async recheck(
    userId: string,
    dto: CheckListingScoreDto,
    periodKey: string,
  ): Promise<boolean> {
    const rows = await this.checkModel.sequelize!.query(
      `UPDATE listing_score_checks
         SET score = :score,
             "bestScore" = GREATEST("bestScore", :score),
             "checksCount" = "checksCount" + 1,
             category = COALESCE(:category, category),
             "updatedAt" = now()
       WHERE "userId" = :userId AND "listingKey" = :listingKey AND "periodKey" = :periodKey
       RETURNING "listingScoreCheckId";`,
      {
        replacements: {
          userId,
          listingKey: dto.listingKey,
          periodKey,
          score: dto.score,
          category: dto.category ?? null,
        },
        type: QueryTypes.SELECT,
      },
    );
    return rows.length > 0;
  }

  /** Adds the listing's row for this month. False when another request added it first. */
  private async insert(
    userId: string,
    dto: CheckListingScoreDto,
    periodKey: string,
  ): Promise<boolean> {
    const rows = await this.checkModel.sequelize!.query(
      `INSERT INTO listing_score_checks
         ("listingScoreCheckId", "userId", "listingKey", "periodKey", "productId", category, "pageKind",
          score, "firstScore", "bestScore", "checksCount", "createdAt", "updatedAt")
       VALUES
         (gen_random_uuid(), :userId, :listingKey, :periodKey, :productId, :category, :pageKind,
          :score, :score, :score, 1, now(), now())
       ON CONFLICT ("userId", "listingKey", "periodKey") DO NOTHING
       RETURNING "listingScoreCheckId";`,
      {
        replacements: {
          userId,
          listingKey: dto.listingKey,
          periodKey,
          productId: dto.productId ?? null,
          category: dto.category ?? null,
          pageKind: dto.pageKind ?? null,
          score: dto.score,
        },
        type: QueryTypes.SELECT,
      },
    );
    return rows.length > 0;
  }
}
