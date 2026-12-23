import { SubscriptionsService } from './subscriptions.service';
import { UserSubscription } from './models/user-subscription.model';
import { PlansService } from '../plans/plans.service';
import { UsageService } from '../usage/usage.service';
import { TeamAccessService } from '../teams/team-access.service';

const seats = (limitValue: number) => ({
  featureKey: 'team.members',
  limitValue,
  isUnlimited: false,
});

/** `plans` is what each user bought; `inTeamOf` is the owner whose team "member" has joined. */
function makeService(
  plans: Record<string, { code: string; features?: object[] }>,
  inTeamOf: string | null,
) {
  const subscriptionModel = {
    findOne: jest.fn(({ where }: { where: { userId: string } }) =>
      Promise.resolve({ plan: plans[where.userId] }),
    ),
  } as unknown as typeof UserSubscription;
  const plansService = {
    findByCode: jest.fn((code: string) =>
      Promise.resolve({
        code,
        features: [
          {
            featureKey: 'listing.score',
            valueType: 'limit',
            isUnlimited: true,
            period: 'monthly',
          },
        ],
      }),
    ),
  } as unknown as PlansService;
  const incrementUsage = jest.fn().mockResolvedValue(1);
  const usageService = {
    currentPeriodKey: jest.fn().mockReturnValue('2026-12-23'),
    incrementUsage,
  } as unknown as UsageService;
  const isMember = jest.fn().mockResolvedValue(inTeamOf !== null);
  const teamAccess = {
    isMember,
    findMembership: jest
      .fn()
      .mockResolvedValue(inTeamOf ? { team: { ownerUserId: inTeamOf } } : null),
  } as unknown as TeamAccessService;
  const service = new SubscriptionsService(
    subscriptionModel,
    plansService,
    usageService,
    teamAccess,
  );
  return { service, incrementUsage, isMember };
}

const ULTRA = { code: 'ROCKET', features: [seats(10)] };

describe('Max through an Ultra team', () => {
  it.each(['FREE', 'PRO'])('gives a %s member Max', async (code) => {
    const { service } = makeService(
      { owner: ULTRA, member: { code } },
      'owner',
    );
    const result = await service.getEffectivePlan('member');
    expect(result.plan?.code).toBe('MAX');
    expect(result.viaTeam).not.toBeNull();
  });

  it.each(['MAX', 'ROCKET'])('keeps a member on their own %s', async (code) => {
    const { service } = makeService(
      { owner: ULTRA, member: { code } },
      'owner',
    );
    const result = await service.getEffectivePlan('member');
    expect(result.plan?.code).toBe(code);
    expect(result.viaTeam).toBeNull();
  });

  it("ends when the owner's plan no longer includes teams", async () => {
    const { service } = makeService(
      { owner: { code: 'FREE', features: [] }, member: { code: 'PRO' } },
      'owner',
    );
    expect((await service.getCurrentPlan('member'))?.code).toBe('PRO');
  });

  it('changes nothing for someone outside a team', async () => {
    const { service } = makeService({ member: { code: 'FREE' } }, null);
    expect((await service.getCurrentPlan('member'))?.code).toBe('FREE');
  });

  it("counts a member's unlimited work per day, and nobody else's", async () => {
    const plans = { owner: ULTRA, member: { code: 'FREE' } };
    const joined = makeService(plans, 'owner');
    await joined.service.recordUsage('member', 'listing.score');
    expect(joined.incrementUsage).toHaveBeenCalledWith(
      'member',
      'listing.score',
      'daily',
      '2026-12-23',
    );

    const outside = makeService({ member: ULTRA }, null);
    await outside.service.recordUsage('member', 'listing.score');
    expect(outside.incrementUsage).not.toHaveBeenCalled();
  });

  it("does not fail the member's action when counting fails", async () => {
    const { service, isMember } = makeService(
      { owner: ULTRA, member: { code: 'FREE' } },
      'owner',
    );
    isMember.mockRejectedValue(new Error('db down'));
    await expect(
      service.recordUsage('member', 'listing.score'),
    ).resolves.toBeUndefined();
  });
});
