import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../users/models/user.model';
import { KeywordIdeasDto } from './dto/keyword-ideas.dto';
import { KeywordResearchResponse } from './dto/keyword-research.response';
import { ResearchKeywordsDto } from './dto/research-keywords.dto';
import { KeywordIdeasReply } from './keyword-ideas';
import { KeywordResearchService } from './keyword-research.service';
import { KeywordUsage, KeywordUsageService } from './keyword-usage.service';

@ApiTags('keyword-research')
@Controller('keyword-research')
@UseGuards(JwtAuthGuard)
export class KeywordResearchController {
  constructor(
    private readonly service: KeywordResearchService,
    private readonly usage: KeywordUsageService,
  ) {}

  /** Both kinds of search use the same monthly allowance: 403 FEATURE_NOT_CONFIGURED (Free, Pro) or LIMIT_REACHED. */
  @Post('ideas')
  @HttpCode(200)
  @ApiOperation({ summary: 'AI search ideas around one word, in groups' })
  ideas(
    @Body() dto: KeywordIdeasDto,
    @CurrentUser() user: User,
  ): Promise<KeywordIdeasReply & { usage: KeywordUsage }> {
    return this.usage.run(
      user.userId,
      {
        kind: 'ideas',
        platform: dto.platform,
        query: dto.keyword,
        input: dto.keyword,
      },
      async () => {
        const reply = await this.service.ideas(user.userId, dto);
        return { reply, count: reply.total };
      },
    );
  }

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Up to 20 AI suggested keywords, a title and a description',
  })
  research(
    @Body() dto: ResearchKeywordsDto,
    @CurrentUser() user: User,
  ): Promise<KeywordResearchResponse & { usage: KeywordUsage }> {
    const { platform, name, category, description, competitorUrls } = dto;
    return this.usage.run(
      user.userId,
      {
        kind: 'product',
        platform,
        query: name.trim(),
        input: [name, category, description, competitorUrls ?? []],
      },
      async () => {
        const reply = await this.service.research(user.userId, dto);
        return { reply, count: reply.keywords.length };
      },
    );
  }
}
