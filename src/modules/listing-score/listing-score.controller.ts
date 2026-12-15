import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/models/user.model';
import { CheckListingScoreDto } from './dto/check-listing-score.dto';
import { ListingScoreService } from './listing-score.service';

@Controller('listing-score')
@ApiTags('listing-score')
@UseGuards(JwtAuthGuard)
export class ListingScoreController {
  constructor(private readonly listingScoreService: ListingScoreService) {}

  /**
   * POST /listing-score/check - the extension scores the listing itself; this is the plan's gate and counter, and the
   * analytics record. 403 (FEATURE_NOT_CONFIGURED on Free, LIMIT_REACHED once the month's listings are used; a listing
   * already counted this month can still be re-checked). Returns where the user stands.
   */
  @Post('check')
  @HttpCode(200)
  check(@Body() dto: CheckListingScoreDto, @CurrentUser() user: User) {
    return this.listingScoreService.check(user.userId, dto);
  }
}
