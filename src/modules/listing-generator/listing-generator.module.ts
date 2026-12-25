import { Module } from '@nestjs/common';
import { ListingGeneratorController } from './listing-generator.controller';
import { ListingGeneratorService } from './listing-generator.service';
import { AiUsageModule } from '../ai-usage/ai-usage.module';
import { GeminiClient } from './gemini/gemini.client';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule, AiUsageModule],
  controllers: [ListingGeneratorController],
  providers: [ListingGeneratorService, GeminiClient],
  exports: [ListingGeneratorService, GeminiClient],
})
export class ListingGeneratorModule {}
