import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Team } from './models/team.model';
import { TeamMember, TeamMemberStatus } from './models/team-member.model';

/**
 * Who is in whose team - all the entitlement engine needs to know. Kept apart from TeamsService, which itself depends
 * on SubscriptionsService.
 */
@Injectable()
export class TeamAccessService {
  constructor(
    @InjectModel(Team) private readonly teamModel: typeof Team,
    @InjectModel(TeamMember)
    private readonly memberModel: typeof TeamMember,
  ) {}

  /** The team this user has joined, if any. */
  findMembership(userId: string): Promise<TeamMember | null> {
    return this.memberModel.findOne({
      where: { userId, status: TeamMemberStatus.ACTIVE },
      include: [Team],
    });
  }

  async isMember(userId: string): Promise<boolean> {
    const count = await this.memberModel.count({
      where: { userId, status: TeamMemberStatus.ACTIVE },
    });
    return count > 0;
  }

  /** Seats taken in the team this user owns: people who joined and open invites. A declined invite frees its seat. */
  async countSeatsUsed(ownerUserId: string): Promise<number> {
    const team = await this.teamModel.findOne({ where: { ownerUserId } });
    if (!team) return 0;
    return this.memberModel.count({
      where: {
        teamId: team.teamId,
        status: { [Op.ne]: TeamMemberStatus.DECLINED },
      },
    });
  }
}
