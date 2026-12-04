import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdminAuthService } from './admin-auth.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import { AdminJwtAuthGuard } from './guards/admin-jwt-auth.guard';
import { CurrentAdmin } from './decorators/current-admin.decorator';
import { AdminUser } from '../models/admin-user.model';

@Controller('admin/auth')
@ApiTags('admin')
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  /** The only unauthenticated admin route: email/password login against admin_users. */
  @Post('login')
  async login(
    @Body() dto: AdminLoginDto,
  ): Promise<{ accessToken: string; admin: AdminProfile }> {
    const admin = await this.adminAuthService.login(dto.email, dto.password);
    return {
      accessToken: this.adminAuthService.issueToken(admin),
      admin: toProfile(admin),
    };
  }

  @Get('me')
  @UseGuards(AdminJwtAuthGuard)
  @ApiBearerAuth()
  me(@CurrentAdmin() admin: AdminUser): AdminProfile {
    return toProfile(admin);
  }
}

type AdminProfile = { adminUserId: string; email: string; name: string };

/** What may leave the server about an admin: never the whole row, which holds the password hash. */
function toProfile({ adminUserId, email, name }: AdminUser): AdminProfile {
  return { adminUserId, email, name };
}
