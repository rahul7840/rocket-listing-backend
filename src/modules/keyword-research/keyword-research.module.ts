import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuthModule } from '../auth/auth.module';
import { ListingGeneratorModule } from '../listing-generator/listing-generator.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { KeywordResearchController } from './keyword-research.controller';
import { KeywordResearchService } from './keyword-research.service';
import { KeywordSearch } from './keyword-search.model';
import { KeywordUsageService } from './keyword-usage.service';

@Module({
  imports: [
    SequelizeModule.forFeature([KeywordSearch]),
    AuthModule,
    ListingGeneratorModule,
    SubscriptionsModule,
  ],
  controllers: [KeywordResearchController],
  providers: [KeywordResearchService, KeywordUsageService],
})
export class KeywordResearchModule {}
