import { EntitlementReason } from '../subscriptions/entitlement.types';
import { SubscriptionDeniedException } from '../subscriptions/exceptions/subscription-denied.exception';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { ListingScoreService } from './listing-score.service';
import { ListingScoreCheck } from './models/listing-score-check.model';

describe('ListingScoreService', () => {
  const dto = { listingKey: 'p:jufus4', score: 72, pageKind: 'edit' as const };
  const when = new Date('2026-12-15T10:00:00Z');
  const standing = (reason: EntitlementReason, used = 3) => ({
    allowed:
      reason === EntitlementReason.ALLOWED ||
      reason === EntitlementReason.UNLIMITED,
    featureKey: 'listing.score',
    reason,
    limit: 20,
    used,
    remaining: 20 - used,
    period: null,
  });

  /** `existing`: the listing already has this month's row. `insertWins`: our insert added the row. */
  function setup(
    reason: EntitlementReason,
    { existing = false, insertWins = true } = {},
  ) {
    const query = jest.fn<Promise<unknown[]>, [string, unknown?]>((sql) =>
      Promise.resolve(
        sql.trim().startsWith('UPDATE')
          ? existing
            ? [{}]
            : []
          : insertWins
            ? [{}]
            : [],
      ),
    );
    const checkLimit = jest
      .fn()
      .mockResolvedValueOnce(standing(reason))
      .mockResolvedValue(standing(EntitlementReason.ALLOWED, 4));
    const recordUsage = jest.fn().mockResolvedValue(undefined);
    const service = new ListingScoreService(
      { sequelize: { query } } as unknown as typeof ListingScoreCheck,
      { checkLimit, recordUsage } as unknown as SubscriptionsService,
    );
    return { service, query, recordUsage };
  }

  it('counts the first check of a listing this month', async () => {
    const { service, recordUsage, query } = setup(EntitlementReason.ALLOWED);
    const res = await service.check('u1', dto, when);
    expect(res).toMatchObject({ counted: true, used: 4, allowed: true });
    expect(recordUsage).toHaveBeenCalledWith('u1', 'listing.score');
    expect(query.mock.calls[1]?.[1]).toMatchObject({
      replacements: { periodKey: '2026-12', listingKey: 'p:jufus4' },
    });
  });

  it('does not count a listing already checked this month, even with the allowance used up', async () => {
    const { service, recordUsage } = setup(EntitlementReason.LIMIT_REACHED, {
      existing: true,
    });
    await expect(service.check('u1', dto, when)).resolves.toMatchObject({
      counted: false,
      allowed: true,
    });
    expect(recordUsage).not.toHaveBeenCalled();
  });

  it('turns a new listing away once the month is used up', async () => {
    const { service, recordUsage } = setup(EntitlementReason.LIMIT_REACHED);
    await expect(service.check('u1', dto, when)).rejects.toBeInstanceOf(
      SubscriptionDeniedException,
    );
    expect(recordUsage).not.toHaveBeenCalled();
  });

  it('turns Free away before touching the table', async () => {
    const { service, query } = setup(EntitlementReason.FEATURE_NOT_CONFIGURED, {
      existing: true,
    });
    await expect(service.check('u1', dto, when)).rejects.toBeInstanceOf(
      SubscriptionDeniedException,
    );
    expect(query).not.toHaveBeenCalled();
  });

  it('does not count twice when a parallel request added the row first', async () => {
    const { service, recordUsage } = setup(EntitlementReason.ALLOWED, {
      insertWins: false,
    });
    await expect(service.check('u1', dto, when)).resolves.toMatchObject({
      counted: false,
    });
    expect(recordUsage).not.toHaveBeenCalled();
  });
});
