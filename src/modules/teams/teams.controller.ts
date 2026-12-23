import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/models/user.model';
import {
  AddTeamMemberDto,
  TeamActivityQueryDto,
  TeamNameDto,
  UpdateTeamMemberDto,
} from './dto/team.dto';
import { TeamsService } from './teams.service';

/**
 * Ultra teams. The owner's routes work on the caller's own team only, and invites are matched on the caller's
 * Google-verified email. Every change answers with the refreshed overview.
 */
@Controller('teams')
@ApiTags('teams')
@UseGuards(JwtAuthGuard)
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Get('me')
  overview(@CurrentUser() user: User) {
    return this.teamsService.overview(user);
  }

  @Post()
  create(@CurrentUser() user: User, @Body() dto: TeamNameDto) {
    return this.teamsService.create(user, dto.name);
  }

  @Patch('me')
  rename(@CurrentUser() user: User, @Body() dto: TeamNameDto) {
    return this.teamsService.rename(user, dto.name);
  }

  @Get('me/activity')
  activity(@CurrentUser() user: User, @Query() query: TeamActivityQueryDto) {
    return this.teamsService.activity(user, query.days);
  }

  @Post('me/members')
  addMember(@CurrentUser() user: User, @Body() dto: AddTeamMemberDto) {
    return this.teamsService.addMember(user, dto);
  }

  @Patch('me/members/:id')
  updateMember(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTeamMemberDto,
  ) {
    return this.teamsService.updateMember(user, id, dto);
  }

  @Delete('me/members/:id')
  removeMember(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.teamsService.removeMember(user, id);
  }

  @Get('me/members/:id/work')
  recentWork(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.teamsService.recentWork(user, id);
  }

  @Post('invites/:id/accept')
  @HttpCode(200)
  accept(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.teamsService.acceptInvite(user, id);
  }

  @Post('invites/:id/decline')
  @HttpCode(200)
  decline(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.teamsService.declineInvite(user, id);
  }

  @Post('leave')
  @HttpCode(200)
  leave(@CurrentUser() user: User) {
    return this.teamsService.leave(user);
  }
}
