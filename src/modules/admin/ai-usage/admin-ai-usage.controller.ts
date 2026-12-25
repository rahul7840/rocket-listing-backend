import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectConnection } from '@nestjs/sequelize';
import { QueryTypes } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AI_PRICES } from '../../ai-usage/ai-prices';
import { AdminJwtAuthGuard } from '../auth/guards/admin-jwt-auth.guard';
import { AiUsageQueryDto } from './dto/ai-usage-query.dto';

const PAGE_SIZE = 20;

/** Indian days, like the rows themselves. The range ends today. */
const TODAY = `(now() AT TIME ZONE 'Asia/Kolkata')::date`;
const IN_RANGE = `day > ${TODAY} - CAST(:days AS integer)`;
/** Sums come back from Postgres as text; double precision is exact far beyond any number here. */
const SUMS = `COALESCE(sum(calls), 0)::float8 AS calls,
              COALESCE(sum("failedCalls"), 0)::float8 AS "failedCalls",
              COALESCE(sum("inputTokens"), 0)::float8 AS "inputTokens",
              COALESCE(sum("outputTokens"), 0)::float8 AS "outputTokens",
              COALESCE(sum("costMicros"), 0)::float8 AS "costMicros"`;

/**
 * AI tokens and cost by day, feature, model and user. Read-only, and it reads only the small daily table.
 * Costs are millionths of a US dollar.
 */
@Controller('admin/ai-usage')
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminJwtAuthGuard)
export class AdminAiUsageController {
  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  private query<T extends object>(
    sql: string,
    replacements: Record<string, number>,
  ): Promise<T[]> {
    return this.sequelize.query<T>(sql, {
      replacements,
      type: QueryTypes.SELECT,
    });
  }

  @Get()
  async usage(@Query() query: AiUsageQueryDto) {
    const days = query.days ?? 30;
    const page = query.page ?? 1;
    const range = { days };

    const [[range_], [today], [allTime], daily, features, models, users] =
      await Promise.all([
        this.query<{ users: number }>(
          `SELECT ${SUMS}, count(DISTINCT "userId")::int AS users FROM ai_usage_daily WHERE ${IN_RANGE}`,
          range,
        ),
        this.query(
          `SELECT ${SUMS} FROM ai_usage_daily WHERE day = ${TODAY}`,
          {},
        ),
        this.query(
          `SELECT ${SUMS}, to_char(min(day), 'YYYY-MM-DD') AS since FROM ai_usage_daily`,
          {},
        ),
        // Every day of the range, the ones without calls too.
        this.query(
          `SELECT to_char(g.day, 'YYYY-MM-DD') AS day, ${SUMS}
             FROM generate_series(${TODAY} - CAST(:days AS integer) + 1, ${TODAY}, interval '1 day') AS g(day)
             LEFT JOIN ai_usage_daily u ON u.day = g.day::date
            GROUP BY g.day ORDER BY g.day`,
          range,
        ),
        this.query(
          `SELECT feature, ${SUMS} FROM ai_usage_daily WHERE ${IN_RANGE}
            GROUP BY feature ORDER BY "costMicros" DESC, calls DESC`,
          range,
        ),
        this.query<{ model: string }>(
          `SELECT model, ${SUMS} FROM ai_usage_daily WHERE ${IN_RANGE}
            GROUP BY model ORDER BY "costMicros" DESC, calls DESC`,
          range,
        ),
        // The plan is the one they have now: an ended one counts as Free, as everywhere else.
        this.query(
          `WITH top AS (
             SELECT "userId", ${SUMS}, to_char(max(day), 'YYYY-MM-DD') AS "lastDay"
               FROM ai_usage_daily WHERE ${IN_RANGE}
              GROUP BY "userId"
              ORDER BY "costMicros" DESC, calls DESC, "userId"
              LIMIT ${PAGE_SIZE} OFFSET :offset
           )
           SELECT top.*, u.email, u."displayName",
                  CASE WHEN u."userId" IS NULL THEN NULL ELSE COALESCE(p.name, 'Free') END AS "planName",
                  u."aiTokensUsed"::float8 AS "allTimeTokens",
                  u."aiCostMicros"::float8 AS "allTimeCostMicros"
             FROM top
             LEFT JOIN users u ON u."userId" = top."userId"
             LEFT JOIN user_subscriptions s ON s."userId" = u."userId" AND s.status = 'active'
                   AND (s."currentPeriodEnd" IS NULL OR s."currentPeriodEnd" > now())
             LEFT JOIN plans p ON p."planId" = s."planId"
            ORDER BY top."costMicros" DESC, top.calls DESC, top."userId"`,
          { ...range, offset: (page - 1) * PAGE_SIZE },
        ),
      ]);

    return {
      days,
      range: range_,
      today,
      allTime,
      daily,
      features,
      models: models.map((m) => ({ ...m, priced: m.model in AI_PRICES })),
      users: { data: users, total: range_.users, page, limit: PAGE_SIZE },
    };
  }
}
