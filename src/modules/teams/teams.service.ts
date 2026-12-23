import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, QueryTypes, UniqueConstraintError } from 'sequelize';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { User } from '../users/models/user.model';
import { Team } from './models/team.model';
import { TeamMember, TeamMemberStatus } from './models/team-member.model';
import { AddTeamMemberDto, UpdateTeamMemberDto } from './dto/team.dto';
import { TEAM_ACTIVITY_FEATURES, TEAM_MEMBERS_FEATURE } from './team.constants';

const DAY_MS = 86_400_000;
const dayKey = (time: number) => new Date(time).toISOString().slice(0, 10);

const ACTIVITY_KEYS = [...Object.values(TEAM_ACTIVITY_FEATURES), 'templates'];
const emptyCounts = () =>
  Object.fromEntries(ACTIVITY_KEYS.map((key) => [key, 0]));

const denied = (code: string, message: string) =>
  new ForbiddenException({ code, message });
const conflict = (code: string, message: string) =>
  new ConflictException({ code, message });

@Injectable()
export class TeamsService {
  constructor(
    @InjectModel(Team) private readonly teamModel: typeof Team,
    @InjectModel(TeamMember)
    private readonly memberModel: typeof TeamMember,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  /** How many people this user's own plan lets them add; 0 when it has no teams. */
  private async seatLimit(userId: string): Promise<number> {
    const result = await this.subscriptionsService.canUse(
      userId,
      TEAM_MEMBERS_FEATURE,
    );
    if (!result.allowed) return 0;
    return result.limit ?? Number.MAX_SAFE_INTEGER;
  }

  private async requireTeamPlan(userId: string): Promise<number> {
    const limit = await this.seatLimit(userId);
    if (limit < 1) {
      throw denied('TEAM_PLAN_REQUIRED', 'Teams come with the Ultra plan.');
    }
    return limit;
  }

  private async ownTeam(userId: string): Promise<Team> {
    const team = await this.teamModel.findOne({
      where: { ownerUserId: userId },
    });
    if (!team) throw new NotFoundException('You have not created a team yet');
    return team;
  }

  private async ownMember(
    userId: string,
    teamMemberId: string,
  ): Promise<TeamMember> {
    const team = await this.ownTeam(userId);
    const member = await this.memberModel.findOne({
      where: { teamMemberId, teamId: team.teamId },
      include: [User],
    });
    if (!member) throw new NotFoundException('Team member not found');
    return member;
  }

  private toMember(member: TeamMember) {
    return {
      teamMemberId: member.teamMemberId,
      email: member.email,
      name: member.name,
      avatar: member.avatar,
      status: member.status,
      joinedAt: member.joinedAt,
      createdAt: member.createdAt as Date,
      lastActiveAt:
        member.status === TeamMemberStatus.ACTIVE
          ? (member.user?.lastActiveAt ?? null)
          : null,
    };
  }

  /** Everything the Team page needs: the team this user owns, the one they work in, and invites waiting for them. */
  async overview(user: User) {
    const [limit, team, membership, invites] = await Promise.all([
      this.seatLimit(user.userId),
      this.teamModel.findOne({
        where: { ownerUserId: user.userId },
        include: [{ model: TeamMember, include: [User] }],
        order: [[{ model: TeamMember, as: 'members' }, 'createdAt', 'ASC']],
      }),
      this.memberModel.findOne({
        where: { userId: user.userId, status: TeamMemberStatus.ACTIVE },
        include: [{ model: Team, include: [User] }],
      }),
      this.memberModel.findAll({
        where: {
          email: user.email.toLowerCase(),
          status: TeamMemberStatus.INVITED,
        },
        include: [{ model: Team, include: [User] }],
        order: [['createdAt', 'DESC']],
      }),
    ]);

    const place = (member: TeamMember) => ({
      teamMemberId: member.teamMemberId,
      teamName: member.team.name,
      ownerName: member.team.owner.displayName ?? member.team.owner.email,
      ownerEmail: member.team.owner.email,
    });
    const members = team?.members ?? [];

    return {
      canManage: limit > 0,
      seatLimit: limit,
      seatsUsed: members.filter((m) => m.status !== TeamMemberStatus.DECLINED)
        .length,
      team: team ? { teamId: team.teamId, name: team.name } : null,
      members: members.map((member) => this.toMember(member)),
      membership: membership
        ? {
            ...place(membership),
            joinedAt: membership.joinedAt,
            // False while the owner's plan has lapsed: the member is on their own plan until it is renewed.
            active: (await this.seatLimit(membership.team.ownerUserId)) > 0,
          }
        : null,
      invites: invites.map(place),
    };
  }

  async create(user: User, name: string) {
    await this.requireTeamPlan(user.userId);
    try {
      await this.teamModel.create({ ownerUserId: user.userId, name });
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw conflict('TEAM_EXISTS', 'You already have a team.');
      }
      throw error;
    }
    return this.overview(user);
  }

  async rename(user: User, name: string) {
    const team = await this.ownTeam(user.userId);
    await team.update({ name });
    return this.overview(user);
  }

  async addMember(user: User, dto: AddTeamMemberDto) {
    const limit = await this.requireTeamPlan(user.userId);
    if (dto.email === user.email.toLowerCase()) {
      throw new BadRequestException({
        code: 'OWN_EMAIL',
        message: 'This is your own email. You are already the team owner.',
      });
    }
    const team = await this.ownTeam(user.userId);
    const avatar = dto.avatar ?? 'initials';

    try {
      await this.teamModel.sequelize!.transaction(async (transaction) => {
        // Locking the team makes adds queue up, so two at once cannot both take the last seat.
        await this.teamModel.findByPk(team.teamId, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        const existing = await this.memberModel.findOne({
          where: { teamId: team.teamId, email: dto.email },
          transaction,
        });
        if (existing && existing.status !== TeamMemberStatus.DECLINED) {
          throw conflict(
            'ALREADY_ADDED',
            'This email is already in your team.',
          );
        }
        const used = await this.memberModel.count({
          where: {
            teamId: team.teamId,
            status: { [Op.ne]: TeamMemberStatus.DECLINED },
          },
          transaction,
        });
        if (used >= limit) {
          throw denied(
            'TEAM_FULL',
            `Your team is full. You can add up to ${limit} people.`,
          );
        }
        const values = {
          name: dto.name,
          avatar,
          status: TeamMemberStatus.INVITED,
          userId: null,
          joinedAt: null,
        };
        // Someone who declined can be asked again.
        if (existing) await existing.update(values, { transaction });
        else {
          await this.memberModel.create(
            { ...values, teamId: team.teamId, email: dto.email },
            { transaction },
          );
        }
      });
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw conflict('ALREADY_ADDED', 'This email is already in your team.');
      }
      throw error;
    }
    return this.overview(user);
  }

  async updateMember(
    user: User,
    teamMemberId: string,
    dto: UpdateTeamMemberDto,
  ) {
    const member = await this.ownMember(user.userId, teamMemberId);
    await member.update({
      ...(dto.name ? { name: dto.name } : {}),
      ...(dto.avatar ? { avatar: dto.avatar } : {}),
    });
    return this.overview(user);
  }

  /** Takes effect at once: the person is back on their own plan. Their own data is not touched. */
  async removeMember(user: User, teamMemberId: string) {
    const member = await this.ownMember(user.userId, teamMemberId);
    await member.destroy();
    return this.overview(user);
  }

  /** An invite can only be answered by the Google account with the invited email. */
  private async ownInvite(
    user: User,
    teamMemberId: string,
  ): Promise<TeamMember> {
    const invite = await this.memberModel.findOne({
      where: {
        teamMemberId,
        email: user.email.toLowerCase(),
        status: TeamMemberStatus.INVITED,
      },
      include: [Team],
    });
    if (!invite) throw new NotFoundException('This invite is no longer open');
    return invite;
  }

  async acceptInvite(user: User, teamMemberId: string) {
    const invite = await this.ownInvite(user, teamMemberId);
    if ((await this.seatLimit(invite.team.ownerUserId)) < 1) {
      throw conflict(
        'TEAM_PAUSED',
        "This team's Ultra plan has ended. Ask the owner to renew it.",
      );
    }
    try {
      await invite.update({
        status: TeamMemberStatus.ACTIVE,
        userId: user.userId,
        joinedAt: new Date(),
      });
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw conflict(
          'ALREADY_IN_TEAM',
          'You are already in another team. Leave it first to join this one.',
        );
      }
      throw error;
    }
    return this.overview(user);
  }

  async declineInvite(user: User, teamMemberId: string) {
    const invite = await this.ownInvite(user, teamMemberId);
    await invite.update({ status: TeamMemberStatus.DECLINED });
    return this.overview(user);
  }

  async leave(user: User) {
    const membership = await this.memberModel.findOne({
      where: { userId: user.userId, status: TeamMemberStatus.ACTIVE },
    });
    if (!membership) throw new NotFoundException('You are not in a team');
    await membership.update({
      status: TeamMemberStatus.DECLINED,
      userId: null,
      joinedAt: null,
    });
    return this.overview(user);
  }

  /**
   * What each member did in the last `days` days (UTC days, like all usage counters), only counting from the day they
   * joined. `payouts` is the net amount of the Meesho payouts they synced for those days, in rupees.
   */
  async activity(user: User, days: number) {
    await this.requireTeamPlan(user.userId);
    const team = await this.ownTeam(user.userId);
    const now = Date.now();
    const from = dayKey(now - (days - 1) * DAY_MS);
    const replacements = {
      teamId: team.teamId,
      from,
      features: Object.keys(TEAM_ACTIVITY_FEATURES),
    };
    const select = <T extends object>(sql: string) =>
      this.teamModel.sequelize!.query<T>(sql, {
        replacements,
        type: QueryTypes.SELECT,
      });

    const [members, usage, templates, payouts] = await Promise.all([
      this.memberModel.findAll({
        where: { teamId: team.teamId, status: TeamMemberStatus.ACTIVE },
        order: [['createdAt', 'ASC']],
      }),
      select<{ id: string; feature: string; day: string; count: number }>(
        `SELECT m."teamMemberId" AS id, u."featureKey" AS feature, u."periodKey" AS day, u."usageCount" AS count
           FROM team_members m
           JOIN usage_counters u ON u."userId" = m."userId"
          WHERE m."teamId" = :teamId AND m.status = 'active'
            AND u."periodType" = 'daily' AND u."featureKey" IN (:features)
            AND u."periodKey" >= :from
            AND u."periodKey" >= to_char(m."joinedAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD')`,
      ),
      select<{ id: string; day: string; count: number }>(
        `SELECT m."teamMemberId" AS id, to_char(t."createdAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
           FROM team_members m
           JOIN templates t ON t."userId" = m."userId" AND t."createdAt" >= m."joinedAt"
          WHERE m."teamId" = :teamId AND m.status = 'active'
            AND t."createdAt" >= CAST(:from AS date) AT TIME ZONE 'UTC'
          GROUP BY 1, 2`,
      ),
      select<{ id: string; net: string; count: number }>(
        `SELECT m."teamMemberId" AS id, SUM(p."netAmount") AS net, COUNT(*)::int AS count
           FROM team_members m
           JOIN config.meesho_payments p ON p."userId" = m."userId"
          WHERE m."teamId" = :teamId AND m.status = 'active' AND p."paymentDate" >= :from
          GROUP BY 1`,
      ),
    ]);

    const byId = new Map(
      members.map((member) => [
        member.teamMemberId,
        {
          teamMemberId: member.teamMemberId,
          counts: emptyCounts(),
          total: 0,
          payouts: null as { net: number; count: number } | null,
          daily: Array.from({ length: days }, (_, i) => ({
            date: dayKey(now - (days - 1 - i) * DAY_MS),
            count: 0,
          })),
        },
      ]),
    );
    const add = (id: string, key: string, day: string, count: number) => {
      const row = byId.get(id);
      if (!row) return;
      row.counts[key] += count;
      row.total += count;
      const point = row.daily.find((d) => d.date === day);
      if (point) point.count += count;
    };
    for (const u of usage) {
      add(u.id, TEAM_ACTIVITY_FEATURES[u.feature], u.day, u.count);
    }
    for (const t of templates) add(t.id, 'templates', t.day, t.count);
    for (const p of payouts) {
      const row = byId.get(p.id);
      if (row) row.payouts = { net: Number(p.net), count: p.count };
    }

    return { days, from, to: dayKey(now), members: [...byId.values()] };
  }

  /** The latest things one member worked on since joining: templates they saved and listings they scored. */
  async recentWork(user: User, teamMemberId: string) {
    await this.requireTeamPlan(user.userId);
    const member = await this.ownMember(user.userId, teamMemberId);
    if (member.status !== TeamMemberStatus.ACTIVE) return [];
    return this.teamModel.sequelize!.query<{
      kind: 'template' | 'score';
      title: string;
      score: number | null;
      at: Date;
    }>(
      `(SELECT 'template' AS kind, name AS title, NULL::int AS score, "createdAt" AS at
          FROM templates WHERE "userId" = :userId AND "createdAt" >= :joinedAt
         ORDER BY "createdAt" DESC LIMIT 20)
       UNION ALL
       (SELECT 'score', COALESCE(category, 'Meesho listing'), score, "updatedAt"
          FROM listing_score_checks WHERE "userId" = :userId AND "updatedAt" >= :joinedAt
         ORDER BY "updatedAt" DESC LIMIT 20)
       ORDER BY at DESC LIMIT 20`,
      {
        replacements: { userId: member.userId, joinedAt: member.joinedAt },
        type: QueryTypes.SELECT,
      },
    );
  }
}
