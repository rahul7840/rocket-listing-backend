import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AxtonContactRateLimitGuard } from './axton-contact-rate-limit.guard';
import { AxtonService } from './axton.service';
import { CreateContactInquiryDto } from './dto/create-contact-inquiry.dto';

/** Public on purpose: the Axton site's visitors are not signed in. Rate-limited per IP. */
@ApiTags('axton')
@Controller('axton')
export class AxtonController {
  constructor(private readonly axton: AxtonService) {}

  @Post('contact')
  @UseGuards(AxtonContactRateLimitGuard)
  @ApiOperation({ summary: 'Save a message from the Axton contact form' })
  contact(@Body() dto: CreateContactInquiryDto, @Req() req: Request) {
    const userAgent = req.headers['user-agent'];
    return this.axton.createInquiry(dto, {
      ipAddress: req.ip ?? null,
      userAgent: typeof userAgent === 'string' ? userAgent : null,
    });
  }
}
