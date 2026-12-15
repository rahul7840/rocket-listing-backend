import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AdminAuthModule } from '../admin/auth/admin-auth.module';
import { AdminCrossSellController } from './admin-cross-sell.controller';
import { CrossSellService } from './cross-sell.service';
import { CrossSellDeal } from './models/cross-sell-deal.model';

/** Cross-selling: side projects billed outside the plans, managed from the admin panel only. */
@Module({
  imports: [SequelizeModule.forFeature([CrossSellDeal]), AdminAuthModule],
  controllers: [AdminCrossSellController],
  providers: [CrossSellService],
})
export class CrossSellModule {}
