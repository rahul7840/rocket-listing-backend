import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuthModule } from '../auth/auth.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { ListingScoreController } from './listing-score.controller';
import { ListingScoreService } from './listing-score.service';
import { ListingScoreCheck } from './models/listing-score-check.model';

@Module({
  imports: [
    SequelizeModule.forFeature([ListingScoreCheck]),
    AuthModule,
    SubscriptionsModule,
  ],
  controllers: [ListingScoreController],
  providers: [ListingScoreService],
})
export class ListingScoreModule {}
