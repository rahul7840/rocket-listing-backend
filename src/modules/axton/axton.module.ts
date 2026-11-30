import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AdminAuthModule } from '../admin/auth/admin-auth.module';
import { AdminAxtonController } from './admin-axton.controller';
import { AxtonContactRateLimitGuard } from './axton-contact-rate-limit.guard';
import { AxtonController } from './axton.controller';
import { AxtonService } from './axton.service';
import { AxtonContactInquiry } from './models/axton-contact-inquiry.model';

/**
 * Axton: the API behind the Axton marketing site (axton-core-logic). Its tables live in the `axton`
 * schema and nothing here reads or writes the Rocket Listing data.
 */
@Module({
  // AdminAuthModule: the guard on the read-only back-office list.
  imports: [SequelizeModule.forFeature([AxtonContactInquiry]), AdminAuthModule],
  controllers: [AxtonController, AdminAxtonController],
  providers: [AxtonService, AxtonContactRateLimitGuard],
})
export class AxtonModule {}
