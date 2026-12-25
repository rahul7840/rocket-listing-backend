import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { GoogleGenAI, Schema, ThinkingLevel } from '@google/genai';
import { AiCaller, AiUsageService } from '../../ai-usage/ai-usage.service';
import { GEMINI_MODEL_CONFIG } from '../config/model.configure';

/**
 * Thin wrapper around the Gemini SDK: one method, structured JSON in and out.
 * Every model/generation setting lives in model.configure.ts, not here.
 */
@Injectable()
export class GeminiClient {
  private readonly logger = new Logger(GeminiClient.name);
  private readonly client: GoogleGenAI;

  constructor(private readonly usage: AiUsageService) {
    if (!GEMINI_MODEL_CONFIG.apiKey) {
      this.logger.warn(
        'GEMINI_API_KEY is not set - listing generation will fail until it is configured in .env',
      );
    }
    this.client = new GoogleGenAI({ apiKey: GEMINI_MODEL_CONFIG.apiKey });
  }

  /**
   * `caller` is who the call is for: its tokens and cost are counted for them, a failed call included.
   * `overrides` lets a caller that wants analysis rather than creative copy lower the sampling temperature;
   * everything else stays in model.configure.ts.
   */
  async generateJson<T>(
    prompt: string,
    responseSchema: Schema,
    caller: AiCaller,
    overrides: {
      temperature?: number;
      maxOutputTokens?: number;
      /** Another Gemini model for this call only. */
      model?: string;
      /** Gemini 3 models only: the 2.5 models reject it. */
      thinkingLevel?: ThinkingLevel;
    } = {},
  ): Promise<T> {
    const model = overrides.model ?? GEMINI_MODEL_CONFIG.model;
    const tokens = { input: 0, cached: 0, output: 0 };
    let failed = true;
    try {
      const response = await this.client.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: overrides.temperature ?? GEMINI_MODEL_CONFIG.temperature,
          topP: GEMINI_MODEL_CONFIG.topP,
          topK: GEMINI_MODEL_CONFIG.topK,
          maxOutputTokens:
            overrides.maxOutputTokens ?? GEMINI_MODEL_CONFIG.maxOutputTokens,
          responseMimeType: 'application/json',
          responseSchema,
          ...(overrides.thinkingLevel
            ? { thinkingConfig: { thinkingLevel: overrides.thinkingLevel } }
            : {}),
          httpOptions: { timeout: GEMINI_MODEL_CONFIG.timeoutMs },
        },
      });

      // Read first: an answer that turns out empty or broken was still paid for.
      const used = response.usageMetadata;
      tokens.input =
        (used?.promptTokenCount ?? 0) + (used?.toolUsePromptTokenCount ?? 0);
      tokens.cached = used?.cachedContentTokenCount ?? 0;
      tokens.output =
        (used?.candidatesTokenCount ?? 0) + (used?.thoughtsTokenCount ?? 0);

      const text = response.text;
      if (!text) throw new Error('Gemini returned an empty response');
      const answer = JSON.parse(text) as T;
      failed = false;
      return answer;
    } catch (error) {
      this.logger.error(
        'Gemini generateContent failed',
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException(
        'Listing field generation is temporarily unavailable',
      );
    } finally {
      void this.usage.record({ ...caller, model, failed, tokens });
    }
  }
}
