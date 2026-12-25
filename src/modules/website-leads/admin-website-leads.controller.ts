import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdminJwtAuthGuard } from '../admin/auth/guards/admin-jwt-auth.guard';
import {
  ListWebsiteLeadsQueryDto,
  UpdateWebsiteLeadDto,
} from './dto/website-lead.dto';
import { WebsiteLeadsService } from './website-leads.service';

/** Back-office: who asked for a website, and whether we have called them. */
@Controller('admin/website-leads')
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminJwtAuthGuard)
export class AdminWebsiteLeadsController {
  constructor(private readonly leads: WebsiteLeadsService) {}

  @Get()
  list(@Query() query: ListWebsiteLeadsQueryDto) {
    return this.leads.list(query);
  }

  @Patch(':id')
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWebsiteLeadDto,
  ) {
    return this.leads.setStatus(id, dto.status);
  }
}
