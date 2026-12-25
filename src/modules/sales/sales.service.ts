import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { QueryTypes } from 'sequelize';
import { AdminUser } from '../admin/models/admin-user.model';
import { User } from '../users/models/user.model';
import { CreateSalesLogDto, ListLeadsQueryDto } from './dto/sales.dto';
import { SalesContactLog } from './models/sales-contact-log.model';
import {
  CLOSED_RESPONSES,
  REACHED_RESPONSES,
  type FollowUpFilter,
  type SalesInterest,
  type SalesResponse,
} from './sales.constants';

export interface SalesLead {
  userId: string;
  email: string;
  displayName: string | null;
  mobileNumber: string;
  isActive: boolean;
  lastActiveAt: Date | null;
  joinedAt: Date;
  /** Current plan's name, null when none is active. */
  plan: string | null;
  logCount: number;
  lastLog: SalesContactLog | null;
}

export interface SalesSummary {
  /** Users with a mobile number. */
  leads: number;
  notContacted: number;
  contacted: number;
  interested: number;
  /** Follow-ups for today or already late, and later ones. */
  followUpsDue: number;
  followUpsUpcoming: number;
  /** By each user's newest entry; somebody can want several things. */
  byInterest: { interest: SalesInterest; users: number }[];
}

/** The team works in India: "today" must not wait for UTC midnight. */
const TODAY = `(now() AT TIME ZONE 'Asia/Kolkata')::date`;
const HAS_NUMBER = `u."mobileNumber" IS NOT NULL AND u."mobileNumber" <> ''`;
/** Each user with their newest entry as `l`. */
const LEADS = `users u
  LEFT JOIN LATERAL (
    SELECT * FROM sales_contact_logs s
     WHERE s."userId" = u."userId"
     ORDER BY s."createdAt" DESC LIMIT 1
  ) l ON true`;

const FOLLOW_UP_SQL: Record<FollowUpFilter, string> = {
  due: `l."followUpOn" <= ${TODAY}`,
  upcoming: `l."followUpOn" > ${TODAY}`,
  any: `l."followUpOn" IS NOT NULL`,
};

/** Sales work on users who gave a mobile number: who was contacted, what they said and what they want. */
@Injectable()
export class SalesService {
  constructor(
    @InjectModel(SalesContactLog)
    private readonly logModel: typeof SalesContactLog,
    @InjectModel(User) private readonly userModel: typeof User,
  ) {}

  async leads(query: ListLeadsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = [HAS_NUMBER];
    const replacements: Record<string, unknown> = {
      limit,
      offset: (page - 1) * limit,
    };

    const search = query.search?.trim();
    if (search) {
      // % and _ are ordinary characters in an email, not wildcards.
      const like = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;
      replacements.search = like(search);
      const match = [`u."displayName" ILIKE :search`, `u.email ILIKE :search`];
      // "98989 09906" and "098989..." find +919898909906.
      const digits = search.replace(/[\s()+-]/g, '').replace(/^0+/, '');
      if (/^\d+$/.test(digits)) {
        replacements.digits = like(digits);
        match.push(`u."mobileNumber" LIKE :digits`);
      }
      where.push(`(${match.join(' OR ')})`);
    }
    if (query.status === 'new') where.push(`l."userId" IS NULL`);
    else if (query.status === 'contacted') where.push(`l.contacted`);
    else if (query.status) {
      where.push(`l.response = :response`);
      replacements.response = query.status;
    }
    if (query.interest) {
      where.push(`:interest = ANY(l.interests)`);
      replacements.interest = query.interest;
    }
    if (query.followUp) where.push(FOLLOW_UP_SQL[query.followUp]);

    const db = this.userModel.sequelize!;
    const condition = where.join(' AND ');
    const [data, [count]] = await Promise.all([
      // Follow-ups that are due come first, the oldest on top, then whoever was active last.
      db.query<SalesLead>(
        `SELECT u."userId", u.email, u."displayName", u."mobileNumber", u."isActive",
                COALESCE(u."lastActiveAt", u."lastLoginAt") AS "lastActiveAt", u."createdAt" AS "joinedAt",
                (SELECT p.name FROM user_subscriptions us JOIN plans p ON p."planId" = us."planId"
                  WHERE us."userId" = u."userId" AND upper(us.status::text) = 'ACTIVE'
                  ORDER BY us."startedAt" DESC LIMIT 1) AS plan,
                (SELECT COUNT(*)::int FROM sales_contact_logs c WHERE c."userId" = u."userId") AS "logCount",
                CASE WHEN l."userId" IS NULL THEN NULL ELSE to_jsonb(l) END AS "lastLog"
           FROM ${LEADS}
          WHERE ${condition}
          ORDER BY (l."followUpOn" <= ${TODAY}) DESC NULLS LAST,
                   CASE WHEN l."followUpOn" <= ${TODAY} THEN l."followUpOn" END,
                   COALESCE(u."lastActiveAt", u."lastLoginAt") DESC NULLS LAST, u."userId"
          LIMIT :limit OFFSET :offset`,
        { replacements, type: QueryTypes.SELECT },
      ),
      db.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM ${LEADS} WHERE ${condition}`,
        { replacements, type: QueryTypes.SELECT },
      ),
    ]);
    return { data, total: count.total, page, limit };
  }

  async summary(): Promise<SalesSummary> {
    const db = this.userModel.sequelize!;
    const [[totals], byInterest] = await Promise.all([
      db.query<Omit<SalesSummary, 'byInterest'>>(
        `SELECT COUNT(*)::int AS leads,
                COUNT(*) FILTER (WHERE l."userId" IS NULL)::int AS "notContacted",
                COUNT(*) FILTER (WHERE l.contacted)::int AS contacted,
                COUNT(*) FILTER (WHERE l.response = 'interested')::int AS interested,
                COUNT(*) FILTER (WHERE ${FOLLOW_UP_SQL.due})::int AS "followUpsDue",
                COUNT(*) FILTER (WHERE ${FOLLOW_UP_SQL.upcoming})::int AS "followUpsUpcoming"
           FROM ${LEADS} WHERE ${HAS_NUMBER}`,
        { type: QueryTypes.SELECT },
      ),
      db.query<SalesSummary['byInterest'][number]>(
        `SELECT i AS interest, COUNT(*)::int AS users
           FROM ${LEADS}, unnest(l.interests) AS i
          WHERE ${HAS_NUMBER}
          GROUP BY i ORDER BY users DESC, i`,
        { type: QueryTypes.SELECT },
      ),
    ]);
    return { ...totals, byInterest };
  }

  /** Where things stand for one page of the Users list, by user id. */
  async latest(userIds: string[]): Promise<Record<string, SalesContactLog>> {
    if (!userIds.length) return {};
    const rows = await this.userModel.sequelize!.query<SalesContactLog>(
      `SELECT DISTINCT ON ("userId") * FROM sales_contact_logs
        WHERE "userId" IN (:userIds) ORDER BY "userId", "createdAt" DESC`,
      { replacements: { userIds }, type: QueryTypes.SELECT },
    );
    return Object.fromEntries(rows.map((row) => [row.userId, row]));
  }

  history(userId: string): Promise<SalesContactLog[]> {
    return this.logModel.findAll({
      where: { userId },
      order: [['createdAt', 'DESC']],
      limit: 100,
    });
  }

  async add(
    userId: string,
    dto: CreateSalesLogDto,
    admin: Pick<AdminUser, 'adminUserId' | 'name'>,
  ): Promise<SalesContactLog> {
    const user = await this.userModel.findByPk(userId);
    if (!user) throw new NotFoundException('User not found');
    if (!user.mobileNumber)
      throw new BadRequestException({
        code: 'NO_MOBILE_NUMBER',
        message: 'This user has not given a mobile number.',
      });

    const closed = CLOSED_RESPONSES.includes(dto.response);
    const followUpOn = closed ? null : (dto.followUpOn ?? null);
    return this.logModel.create({
      userId,
      response: dto.response,
      contacted: (REACHED_RESPONSES as readonly SalesResponse[]).includes(
        dto.response,
      ),
      channel: dto.channel,
      interests: dto.interests,
      notes: dto.notes ?? null,
      followUpOn,
      followUpNote: followUpOn ? (dto.followUpNote ?? null) : null,
      salesPerson: dto.salesPerson ?? admin.name,
      adminUserId: admin.adminUserId,
    });
  }
}
