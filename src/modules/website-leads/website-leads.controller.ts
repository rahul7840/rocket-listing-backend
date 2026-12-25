import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AxtonContactRateLimitGuard } from '../axton/axton-contact-rate-limit.guard';
import { CreateWebsiteLeadDto } from './dto/website-lead.dto';
import { WebsiteLeadsService } from './website-leads.service';

/** Public on purpose: blog readers are not signed in. Rate-limited per IP. */
@ApiTags('website-leads')
@Controller('website-leads')
export class WebsiteLeadsController {
  constructor(private readonly leads: WebsiteLeadsService) {}

  @Post()
  @UseGuards(AxtonContactRateLimitGuard)
  @ApiOperation({ summary: 'Ask for a call about having a website built' })
  create(@Body() dto: CreateWebsiteLeadDto) {
    return this.leads.create(dto);
  }
}
