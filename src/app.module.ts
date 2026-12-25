import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import configuration from './config/configuration';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { RecordingsModule } from './modules/recordings/recordings.module';
import { TemplatesModule } from './modules/templates/templates.module';
import { ListingGeneratorModule } from './modules/listing-generator/listing-generator.module';
import { ImageProcessingModule } from './modules/image-processing/image-processing.module';
import { PlansModule } from './modules/plans/plans.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { SubscriptionsHttpModule } from './modules/subscriptions/subscriptions-http.module';
import { UsageModule } from './modules/usage/usage.module';
import { AdminModule } from './modules/admin/admin.module';
import { MeeshoPaymentsModule } from './modules/meesho-payments/meesho-payments.module';
import { ProductCostsModule } from './modules/product-costs/product-costs.module';
import { MeeshoCategoriesModule } from './modules/meesho-categories/meesho-categories.module';
import { ListingPriceModule } from './modules/listing-price/listing-price.module';
import { SellerAnalysisModule } from './modules/seller-analysis/seller-analysis.module';
import { ListingsModule } from './modules/listings/listings.module';
import { PaymentGatewayModule } from './modules/payment-gateway/payment-gateway.module';
import { LearningModule } from './modules/learning/learning.module';
import { SupplierDetailsModule } from './modules/supplier-details/supplier-details.module';
import { ListingScoreModule } from './modules/listing-score/listing-score.module';
import { AxtonModule } from './modules/axton/axton.module';
import { CrossSellModule } from './modules/cross-sell/cross-sell.module';
import { TeamsModule } from './modules/teams/teams.module';
import { SalesModule } from './modules/sales/sales.module';
import { KeywordResearchModule } from './modules/keyword-research/keyword-research.module';
import { WebsiteLeadsModule } from './modules/website-leads/website-leads.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    DatabaseModule,
    AuthModule,
    UsersModule,
    RecordingsModule,
    TemplatesModule,
    ListingGeneratorModule,
    ImageProcessingModule,
    PlansModule,
    SubscriptionsModule,
    SubscriptionsHttpModule,
    UsageModule,
    AdminModule,
    MeeshoPaymentsModule,
    ProductCostsModule,
    MeeshoCategoriesModule,
    ListingPriceModule,
    SellerAnalysisModule,
    ListingsModule,
    PaymentGatewayModule,
    LearningModule,
    SupplierDetailsModule,
    ListingScoreModule,
    AxtonModule,
    CrossSellModule,
    TeamsModule,
    SalesModule,
    KeywordResearchModule,
    WebsiteLeadsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
