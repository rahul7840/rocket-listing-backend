import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AiTokens, costMicros } from './ai-prices';

export type AiFeature = 'listing_fill' | 'keyword_research' | 'product_report';

/** Who an AI call is for. Required on every call, so none can go uncounted. */
export interface AiCaller {
  userId: string;
  feature: AiFeature;
}

export interface AiCall extends AiCaller {
  model: string;
  failed: boolean;
  tokens: AiTokens;
}

@Injectable()
export class AiUsageService {
  private readonly logger = new Logger(AiUsageService.name);

  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  /**
   * Adds one AI call to the day's row and to the user's totals, in one statement. Callers do not wait for it, and it
   * never throws: counting must not slow down or break the feature that made the call.
   */
  async record(call: AiCall): Promise<void> {
    const { input, cached, output } = call.tokens;
    try {
      await this.sequelize.query(
        `WITH day_row AS (
           INSERT INTO ai_usage_daily AS d
             (day, "userId", feature, model, calls, "failedCalls", "inputTokens", "cachedTokens", "outputTokens", "costMicros", "createdAt", "updatedAt")
           VALUES
             ((now() AT TIME ZONE 'Asia/Kolkata')::date, :userId, :feature, :model, 1, :failed, :input, :cached, :output, :cost, now(), now())
           ON CONFLICT (day, "userId", feature, model) DO UPDATE SET
             calls = d.calls + 1,
             "failedCalls" = d."failedCalls" + excluded."failedCalls",
             "inputTokens" = d."inputTokens" + excluded."inputTokens",
             "cachedTokens" = d."cachedTokens" + excluded."cachedTokens",
             "outputTokens" = d."outputTokens" + excluded."outputTokens",
             "costMicros" = d."costMicros" + excluded."costMicros",
             "updatedAt" = now()
         )
         UPDATE users
            SET "aiTokensUsed" = "aiTokensUsed" + :input + :output,
                "aiCostMicros" = "aiCostMicros" + :cost
          WHERE "userId" = :userId`,
        {
          replacements: {
            userId: call.userId,
            feature: call.feature,
            model: call.model,
            failed: call.failed ? 1 : 0,
            input,
            cached,
            output,
            cost: costMicros(call.model, call.tokens),
          },
        },
      );
    } catch (error) {
      this.logger.error(
        `AI call not counted: ${JSON.stringify(call)}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
