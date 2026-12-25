import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AdminAuthModule } from '../admin/auth/admin-auth.module';
import { AxtonContactRateLimitGuard } from '../axton/axton-contact-rate-limit.guard';
import { AdminWebsiteLeadsController } from './admin-website-leads.controller';
import { WebsiteLead } from './models/website-lead.model';
import { WebsiteLeadsController } from './website-leads.controller';
import { WebsiteLeadsService } from './website-leads.service';

@Module({
  imports: [SequelizeModule.forFeature([WebsiteLead]), AdminAuthModule],
  controllers: [WebsiteLeadsController, AdminWebsiteLeadsController],
  // Its own instance of the guard, so its count is separate from Axton's form.
  providers: [WebsiteLeadsService, AxtonContactRateLimitGuard],
})
export class WebsiteLeadsModule {}
