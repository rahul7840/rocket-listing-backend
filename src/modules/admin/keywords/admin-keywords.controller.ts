import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectModel } from '@nestjs/sequelize';
import { Op, QueryTypes, WhereOptions } from 'sequelize';
import { KeywordSearch } from '../../keyword-research/keyword-search.model';
import { KEYWORD_RESEARCH_FEATURE } from '../../subscriptions/listing-pro-features';
import { User } from '../../users/models/user.model';
import { AdminJwtAuthGuard } from '../auth/guards/admin-jwt-auth.guard';
import { ListKeywordSearchesQueryDto } from './dto/list-keyword-searches-query.dto';

/** Back-office view of keyword research: how much is used, by whom, and what they search. Read-only. */
@Controller('admin/keywords')
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminJwtAuthGuard)
export class AdminKeywordsController {
  constructor(
    @InjectModel(KeywordSearch)
    private readonly searchModel: typeof KeywordSearch,
  ) {}

  @Get()
  async list(@Query() query: ListKeywordSearchesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: WhereOptions = {};
    const search = query.search?.trim();
    if (search) {
      const like = { [Op.iLike]: `%${search.replace(/[\\%_]/g, '\\$&')}%` };
      Object.assign(where, {
        [Op.or]: [
          { query: like },
          { '$user.email$': like },
          { '$user.displayName$': like },
        ],
      });
    }
    // The same month the plan's allowance is counted in (UTC, like every other limit).
    const month = new Date().toISOString().slice(0, 7);
    const sequelize = this.searchModel.sequelize!;

    const [{ rows, count }, [totals], topUsers] = await Promise.all([
      this.searchModel.findAndCountAll({
        where,
        attributes: { exclude: ['result', 'inputHash'] },
        include: [
          { model: User, attributes: ['userId', 'email', 'displayName'] },
        ],
        order: [['createdAt', 'DESC']],
        limit,
        offset: (page - 1) * limit,
        subQuery: false,
      }),
      sequelize.query<Record<string, string>>(
        `SELECT count(*) FILTER (WHERE status = 'done') AS all_time,
                count(*) FILTER (WHERE status = 'done' AND "createdAt" >= :monthStart) AS this_month,
                count(DISTINCT "userId") FILTER (WHERE status = 'done' AND "createdAt" >= :monthStart) AS users_this_month,
                count(*) FILTER (WHERE status = 'failed' AND "createdAt" >= :monthStart) AS failed_this_month
           FROM keyword_searches`,
        {
          replacements: { monthStart: `${month}-01T00:00:00Z` },
          type: QueryTypes.SELECT,
        },
      ),
      sequelize.query<object>(
        `SELECT u."userId", u.email, u."displayName", c."usageCount" AS used, c."updatedAt" AS "lastUsedAt"
           FROM usage_counters c JOIN users u ON u."userId" = c."userId"
          WHERE c."featureKey" = :featureKey AND c."periodType" = 'monthly'
            AND c."periodKey" = :month AND c."usageCount" > 0
          ORDER BY c."usageCount" DESC, c."updatedAt" DESC LIMIT 10`,
        {
          replacements: { featureKey: KEYWORD_RESEARCH_FEATURE, month },
          type: QueryTypes.SELECT,
        },
      ),
    ]);

    return {
      data: rows,
      total: count,
      page,
      limit,
      month,
      totals: {
        allTime: Number(totals.all_time),
        thisMonth: Number(totals.this_month),
        usersThisMonth: Number(totals.users_this_month),
        failedThisMonth: Number(totals.failed_this_month),
      },
      topUsers,
    };
  }
}
