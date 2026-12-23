import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Team } from './models/team.model';
import { TeamMember } from './models/team-member.model';
import { TeamAccessService } from './team-access.service';

@Module({
  imports: [SequelizeModule.forFeature([Team, TeamMember])],
  providers: [TeamAccessService],
  exports: [TeamAccessService, SequelizeModule],
})
export class TeamAccessModule {}
