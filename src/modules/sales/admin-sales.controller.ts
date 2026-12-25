import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentAdmin } from '../admin/auth/decorators/current-admin.decorator';
import { AdminJwtAuthGuard } from '../admin/auth/guards/admin-jwt-auth.guard';
import { AdminUser } from '../admin/models/admin-user.model';
import {
  CreateSalesLogDto,
  LatestLogsQueryDto,
  ListLeadsQueryDto,
} from './dto/sales.dto';
import { SalesService } from './sales.service';

/** Back-office: contacting users who gave a mobile number, and what came of it. */
@Controller('admin/sales')
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminJwtAuthGuard)
export class AdminSalesController {
  constructor(private readonly sales: SalesService) {}

  @Get('summary')
  summary() {
    return this.sales.summary();
  }

  @Get('leads')
  leads(@Query() query: ListLeadsQueryDto) {
    return this.sales.leads(query);
  }

  @Get('latest')
  latest(@Query() query: LatestLogsQueryDto) {
    return this.sales.latest(query.userIds);
  }

  @Get('users/:id/logs')
  history(@Param('id', ParseUUIDPipe) id: string) {
    return this.sales.history(id);
  }

  @Post('users/:id/logs')
  add(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSalesLogDto,
    @CurrentAdmin() admin: AdminUser,
  ) {
    return this.sales.add(id, dto, admin);
  }
}
