import { EntitlementReason } from '../subscriptions/entitlement.types';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { cleanIdeas } from './keyword-ideas';
import { KeywordSearch } from './keyword-search.model';
import {
  KeywordUsageService,
  MAX_FAILED_PER_HOUR,
} from './keyword-usage.service';

const search = (input = 'kurti') => ({
  kind: 'ideas' as const,
  platform: 'meesho',
  query: input,
  input,
});

function setup(reason = EntitlementReason.ALLOWED) {
  const rows: Array<Record<string, unknown>> = [];
  const model = {
    findOne: jest.fn(({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(
        rows.find(
          (r) =>
            r.status === 'done' &&
            r.inputHash === where.inputHash &&
            r.userId === where.userId,
        ) ?? null,
      ),
    ),
    count: jest.fn(() =>
      Promise.resolve(rows.filter((r) => r.status === 'failed').length),
    ),
    create: jest.fn((row: Record<string, unknown>) => {
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
  const standing = {
    allowed: reason === EntitlementReason.ALLOWED,
    reason,
    limit: 100,
    used: 4,
    remaining: 96,
  };
  const use = {
    standing: { ...standing, used: 5, remaining: 95 },
    done: jest.fn().mockResolvedValue(undefined),
    giveBack: jest.fn().mockResolvedValue(undefined),
  };
  const subscriptions = {
    checkLimit: jest.fn().mockResolvedValue(standing),
    takeUse: jest.fn().mockResolvedValue(use),
  };
  const service = new KeywordUsageService(
    model as unknown as typeof KeywordSearch,
    subscriptions as unknown as SubscriptionsService,
  );
  const generate = jest.fn().mockResolvedValue({ reply: { a: 1 }, count: 1 });
  return { rows, use, subscriptions, service, generate };
}

describe('KeywordUsageService', () => {
  it('counts one search, then answers the same one from the saved reply', async () => {
    const t = setup();
    await expect(t.service.run('u', search(), t.generate)).resolves.toEqual({
      a: 1,
      usage: { limit: 100, used: 5, remaining: 95, counted: true },
    });
    const again = await t.service.run('u', search(), t.generate);
    expect(again.usage.counted).toBe(false);
    expect(t.generate).toHaveBeenCalledTimes(1);
    expect(t.subscriptions.takeUse).toHaveBeenCalledTimes(1);
  });

  it('runs a double click once, and never shares an answer between users', async () => {
    const t = setup();
    await Promise.all([
      t.service.run('u', search(), t.generate),
      t.service.run('u', search(), t.generate),
    ]);
    expect(t.generate).toHaveBeenCalledTimes(1);
    await t.service.run('other', search(), t.generate);
    expect(t.generate).toHaveBeenCalledTimes(2);
  });

  it('refuses a plan without it before any work, saved answers included', async () => {
    const t = setup(EntitlementReason.FEATURE_NOT_CONFIGURED);
    await expect(
      t.service.run('u', search(), t.generate),
    ).rejects.toMatchObject({ status: 403 });
    expect(t.generate).not.toHaveBeenCalled();
  });

  it('gives a failed search back, and stops endless failing ones', async () => {
    const t = setup();
    t.generate.mockRejectedValue(new Error('AI down'));
    for (let i = 0; i < MAX_FAILED_PER_HOUR; i += 1)
      await expect(
        t.service.run('u', search(`k${i}`), t.generate),
      ).rejects.toThrow('AI down');
    expect(t.use.giveBack).toHaveBeenCalledTimes(MAX_FAILED_PER_HOUR);
    expect(t.use.done).not.toHaveBeenCalled();
    await expect(
      t.service.run('u', search('new'), t.generate),
    ).rejects.toMatchObject({ status: 429 });
    expect(t.generate).toHaveBeenCalledTimes(MAX_FAILED_PER_HOUR);
  });
});

describe('cleanIdeas', () => {
  const raw = {
    isProduct: true,
    productWords: ['kurta'],
    popular: ['Kurti', 'kurti for women', 'kurtis for woman', 'saree'],
    details: [
      'kurti for women',
      'cotton kurti',
      'kurti escort',
      'meesho kurti',
    ],
    local: ['kurta safed', 5],
    price: null,
  };
  it('keeps each idea once, about this product, without unsafe or shop words', () => {
    const reply = cleanIdeas(raw, 'kurti');
    const all = reply.groups.flatMap((g) => g.keywords);
    expect(all).toEqual(
      expect.arrayContaining([
        'kurti',
        'kurti for women',
        'cotton kurti',
        'kurta safed',
      ]),
    );
    expect(all).not.toEqual(expect.arrayContaining(['saree']));
    expect(all.join()).not.toMatch(/escort|meesho/);
    expect(all.filter((k) => k === 'kurti for women')).toHaveLength(1);
    expect(reply.total).toBe(all.length);
  });
  it.each([
    [{ ...raw, isProduct: false }, 'asdf'],
    [raw, 'escort'],
    [null, 'kurti'],
  ])('gives nothing for what is not a product', (reply, seed) =>
    expect(cleanIdeas(reply, seed).total).toBe(0),
  );
});
