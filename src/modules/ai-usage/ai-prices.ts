/** US dollars per million tokens, which is also millionths of a dollar per token. */
interface ModelPrice {
  input: number;
  cachedInput: number;
  /** Thinking tokens are billed as output. */
  output: number;
}

/**
 * Paid Standard tier, text, from ai.google.dev/gemini-api/docs/pricing, read on 25 Dec 2026. Add a model here before
 * using it: a call to a model that is not listed is counted with its tokens but no cost, and the admin page says so.
 */
export const AI_PRICES: Record<string, ModelPrice> = {
  'gemini-3.1-flash-lite': { input: 0.25, cachedInput: 0.025, output: 1.5 },
  'gemini-2.5-flash-lite': { input: 0.1, cachedInput: 0.01, output: 0.4 },
};

export interface AiTokens {
  /** Includes `cached`. */
  input: number;
  cached: number;
  output: number;
}

/** Millionths of a US dollar. */
export function costMicros(model: string, tokens: AiTokens): number {
  const price = AI_PRICES[model];
  if (!price) return 0;
  const cached = Math.min(tokens.cached, tokens.input);
  return Math.round(
    (tokens.input - cached) * price.input +
      cached * price.cachedInput +
      tokens.output * price.output,
  );
}
