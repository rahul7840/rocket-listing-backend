import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdminJwtAuthGuard } from '../admin/auth/guards/admin-jwt-auth.guard';
import { AxtonService } from './axton.service';
import { ListContactInquiriesQueryDto } from './dto/list-contact-inquiries-query.dto';

/** Back-office view of the Axton contact-form messages, newest first. Read-only. */
@Controller('admin/axton')
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminJwtAuthGuard)
export class AdminAxtonController {
  constructor(private readonly axton: AxtonService) {}

  @Get('inquiries')
  list(@Query() query: ListContactInquiriesQueryDto) {
    return this.axton.listInquiries(query);
  }
}
