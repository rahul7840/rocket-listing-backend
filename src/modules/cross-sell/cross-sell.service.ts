import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, QueryTypes, WhereOptions } from 'sequelize';
import {
  CreateCrossSellDealDto,
  ListCrossSellDealsQueryDto,
  UpdateCrossSellDealDto,
} from './dto/cross-sell-deal.dto';
import { CrossSellDeal } from './models/cross-sell-deal.model';

export interface CrossSellSummary {
  /** Paise received across every deal (money in hand). */
  earned: number;
  /** Paise still to come from deals in progress or delivered. */
  pending: number;
  /** Paise quoted in proposals not yet agreed. */
  proposals: number;
  deals: number;
  inProgress: number;
  delivered: number;
  clients: number;
  /** Paise received this calendar month and the one before (by the day money came in). */
  thisMonth: number;
  lastMonth: number;
  /** The last 12 months, oldest first. */
  monthly: { month: string; earned: number; deals: number }[];
  /** A deal with two services counts in both. */
  byService: { service: string; deals: number; earned: number }[];
}

/** "2026-12-15" in UTC, the day money counts as received when no date was given. */
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Cross-selling: side projects billed outside the Rocket Listing plans. The admin panel adds, edits and removes
 * them by hand; the summary feeds the dashboard's earnings numbers.
 */
@Injectable()
export class CrossSellService {
  constructor(
    @InjectModel(CrossSellDeal)
    private readonly dealModel: typeof CrossSellDeal,
  ) {}

  async list(query: ListCrossSellDealsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: WhereOptions = {};
    if (query.status) Object.assign(where, { status: query.status });

    const search = query.search?.trim();
    if (search) {
      const like = { [Op.iLike]: `%${search}%` };
      Object.assign(where, {
        [Op.or]: [{ clientName: like }, { project: like }, { website: like }],
      });
    }

    const { rows, count } = await this.dealModel.findAndCountAll({
      where,
      order: [
        ['wonAt', 'DESC'],
        ['createdAt', 'DESC'],
      ],
      limit,
      offset: (page - 1) * limit,
    });
    return { data: rows, total: count, page, limit };
  }

  async create(dto: CreateCrossSellDealDto): Promise<CrossSellDeal> {
    const received = dto.received ?? 0;
    assertReceivedFits(dto.amount, received);
    return this.dealModel.create({
      ...dto,
      website: dto.website ? cleanWebsite(dto.website) : null,
      received,
      status: dto.status ?? 'in_progress',
      paidAt: dto.paidAt ?? (received > 0 ? today() : null),
    });
  }

  async update(
    id: string,
    dto: UpdateCrossSellDealDto,
  ): Promise<CrossSellDeal> {
    const deal = await this.dealModel.findByPk(id);
    if (!deal) throw new NotFoundException('Deal not found');

    const amount = dto.amount ?? deal.amount;
    const received = dto.received ?? deal.received;
    assertReceivedFits(amount, received);

    const changes: Partial<CrossSellDeal> = {
      ...dto,
    } as Partial<CrossSellDeal>;
    if (dto.website !== undefined)
      changes.website = dto.website ? cleanWebsite(dto.website) : null;
    // More money came in and no date was given: it came in today.
    if (dto.paidAt === undefined && received > deal.received)
      changes.paidAt = today();
    return deal.update(changes);
  }

  async remove(id: string): Promise<{ ok: true }> {
    const removed = await this.dealModel.destroy({
      where: { crossSellDealId: id },
    });
    if (!removed) throw new NotFoundException('Deal not found');
    return { ok: true };
  }

  async summary(): Promise<CrossSellSummary> {
    const db = this.dealModel.sequelize!;
    // Money counts in the month it came in; a deal without a payment date falls back to the day it was agreed.
    const [totals] = await db.query<
      Omit<CrossSellSummary, 'monthly' | 'byService'>
    >(
      `SELECT
         COALESCE(SUM(received), 0)::float8 AS earned,
         COALESCE(SUM(GREATEST(amount - received, 0)) FILTER (WHERE status IN ('in_progress', 'delivered')), 0)::float8 AS pending,
         COALESCE(SUM(amount) FILTER (WHERE status = 'proposal'), 0)::float8 AS proposals,
         COUNT(*) FILTER (WHERE status <> 'cancelled')::int AS deals,
         COUNT(*) FILTER (WHERE status = 'in_progress')::int AS "inProgress",
         COUNT(*) FILTER (WHERE status = 'delivered')::int AS delivered,
         COUNT(DISTINCT lower("clientName")) FILTER (WHERE status <> 'cancelled')::int AS clients,
         COALESCE(SUM(received) FILTER (
           WHERE COALESCE("paidAt", "wonAt") >= date_trunc('month', now())::date
         ), 0)::float8 AS "thisMonth",
         COALESCE(SUM(received) FILTER (
           WHERE COALESCE("paidAt", "wonAt") >= (date_trunc('month', now()) - interval '1 month')::date
             AND COALESCE("paidAt", "wonAt") < date_trunc('month', now())::date
         ), 0)::float8 AS "lastMonth"
       FROM cross_sell_deals`,
      { type: QueryTypes.SELECT },
    );

    const monthly = await db.query<CrossSellSummary['monthly'][number]>(
      `SELECT to_char(m, 'YYYY-MM') AS month,
              COALESCE(SUM(d.received), 0)::float8 AS earned,
              COUNT(d."crossSellDealId")::int AS deals
         FROM generate_series(
                date_trunc('month', now()) - interval '11 months',
                date_trunc('month', now()),
                interval '1 month'
              ) AS m
         LEFT JOIN cross_sell_deals d
           ON d.received > 0
          AND date_trunc('month', COALESCE(d."paidAt", d."wonAt")) = m
        GROUP BY m
        ORDER BY m`,
      { type: QueryTypes.SELECT },
    );

    const byService = await db.query<CrossSellSummary['byService'][number]>(
      `SELECT s AS service, COUNT(*)::int AS deals, COALESCE(SUM(d.received), 0)::float8 AS earned
         FROM cross_sell_deals d, unnest(d.services) AS s
        WHERE d.status <> 'cancelled'
        GROUP BY s
        ORDER BY earned DESC, deals DESC`,
      { type: QueryTypes.SELECT },
    );

    return { ...totals, monthly, byService };
  }
}

function assertReceivedFits(amount: number, received: number): void {
  if (received > amount) {
    throw new BadRequestException({
      code: 'RECEIVED_OVER_AMOUNT',
      message: 'Received cannot be more than the deal amount.',
    });
  }
}

/** "https://www.Dotgol.in/" -> "dotgol.in": stored as a bare domain, shown and linked the same way everywhere. */
export function cleanWebsite(value: string): string {
  return value
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}
