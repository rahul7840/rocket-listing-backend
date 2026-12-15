import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdminJwtAuthGuard } from '../admin/auth/guards/admin-jwt-auth.guard';
import { CrossSellService } from './cross-sell.service';
import {
  CreateCrossSellDealDto,
  ListCrossSellDealsQueryDto,
  UpdateCrossSellDealDto,
} from './dto/cross-sell-deal.dto';

/** Back-office: side projects billed outside the plans (websites, POS, apps) and what they earned. */
@Controller('admin/cross-sell')
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminJwtAuthGuard)
export class AdminCrossSellController {
  constructor(private readonly crossSell: CrossSellService) {}

  @Get('summary')
  summary() {
    return this.crossSell.summary();
  }

  @Get('deals')
  list(@Query() query: ListCrossSellDealsQueryDto) {
    return this.crossSell.list(query);
  }

  @Post('deals')
  create(@Body() dto: CreateCrossSellDealDto) {
    return this.crossSell.create(dto);
  }

  @Patch('deals/:id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCrossSellDealDto,
  ) {
    return this.crossSell.update(id, dto);
  }

  @Delete('deals/:id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.crossSell.remove(id);
  }
}
