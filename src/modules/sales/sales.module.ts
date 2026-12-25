import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AdminAuthModule } from '../admin/auth/admin-auth.module';
import { User } from '../users/models/user.model';
import { AdminSalesController } from './admin-sales.controller';
import { SalesContactLog } from './models/sales-contact-log.model';
import { SalesService } from './sales.service';

/** Sales: contact notes and follow-ups on users who gave a mobile number, for the admin panel only. */
@Module({
  imports: [
    SequelizeModule.forFeature([SalesContactLog, User]),
    AdminAuthModule,
  ],
  controllers: [AdminSalesController],
  providers: [SalesService],
})
export class SalesModule {}
