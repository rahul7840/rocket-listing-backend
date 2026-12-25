import { AiUsageService } from '../../ai-usage/ai-usage.service';
import { GeminiClient } from './gemini.client';

const caller = { userId: 'u1', feature: 'listing_fill' as const };
const usageMetadata = {
  promptTokenCount: 100,
  cachedContentTokenCount: 40,
  candidatesTokenCount: 20,
  thoughtsTokenCount: 5,
};

function setup(answer: () => Promise<object>) {
  const record = jest.fn().mockResolvedValue(undefined);
  const client = new GeminiClient({ record } as unknown as AiUsageService);
  Object.assign(client, { client: { models: { generateContent: answer } } });
  jest.spyOn(client['logger'], 'error').mockImplementation();
  return { client, record };
}

describe('GeminiClient usage', () => {
  it('counts thinking tokens as output', async () => {
    const { client, record } = setup(() =>
      Promise.resolve({ text: '{"a":1}', usageMetadata }),
    );
    await expect(client.generateJson('p', {}, caller)).resolves.toEqual({
      a: 1,
    });
    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        ...caller,
        failed: false,
        tokens: { input: 100, cached: 40, output: 25 },
      }),
    );
  });

  it('still counts the tokens of an answer that was cut off', async () => {
    const { client, record } = setup(() =>
      Promise.resolve({ text: '{"a":', usageMetadata }),
    );
    await expect(client.generateJson('p', {}, caller)).rejects.toMatchObject({
      status: 503,
    });
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        failed: true,
        tokens: { input: 100, cached: 40, output: 25 },
      }),
    );
  });

  it('counts a call that got no answer as failed, without tokens', async () => {
    const { client, record } = setup(() => Promise.reject(new Error('503')));
    await expect(client.generateJson('p', {}, caller)).rejects.toBeDefined();
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        failed: true,
        tokens: { input: 0, cached: 0, output: 0 },
      }),
    );
  });
});
