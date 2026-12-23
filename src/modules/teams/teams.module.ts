import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { TeamAccessModule } from './team-access.module';
import { TeamsController } from './teams.controller';
import { TeamsService } from './teams.service';

/** Ultra teams: an owner adds people by email, they get Max, and the owner sees their work. */
@Module({
  imports: [TeamAccessModule, SubscriptionsModule, AuthModule],
  controllers: [TeamsController],
  providers: [TeamsService],
})
export class TeamsModule {}
