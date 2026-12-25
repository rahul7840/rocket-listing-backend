import { Sequelize } from 'sequelize-typescript';
import { costMicros } from './ai-prices';
import { AiUsageService } from './ai-usage.service';

describe('costMicros', () => {
  it('prices input, cached input and output apart', () => {
    // 1M in (200k of it cached) and 1M out on 3.1 Flash-Lite: $0.20 + $0.005 + $1.50.
    expect(
      costMicros('gemini-3.1-flash-lite', {
        input: 1_000_000,
        cached: 200_000,
        output: 1_000_000,
      }),
    ).toBe(1_705_000);
  });
  it('gives no cost for a model without a price', () =>
    expect(costMicros('other', { input: 10, cached: 0, output: 10 })).toBe(0));
});

it('never throws when the usage cannot be saved', async () => {
  const query = jest.fn().mockRejectedValue(new Error('db down'));
  const service = new AiUsageService({ query } as unknown as Sequelize);
  jest.spyOn(service['logger'], 'error').mockImplementation();
  await expect(
    service.record({
      userId: 'u',
      feature: 'listing_fill',
      model: 'm',
      failed: false,
      tokens: { input: 1, cached: 0, output: 1 },
    }),
  ).resolves.toBeUndefined();
});
