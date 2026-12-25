import {
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Schema, ThinkingLevel, Type } from '@google/genai';
import { GeminiClient } from '../listing-generator/gemini/gemini.client';
import { productNameFromLink } from './competitor-link';
import {
  KEYWORD_GROUPS,
  KeywordResearchResponse,
} from './dto/keyword-research.response';
import { KeywordIdeasDto } from './dto/keyword-ideas.dto';
import { ResearchKeywordsDto } from './dto/research-keywords.dto';
import {
  IDEAS_SCHEMA,
  KeywordIdeasReply,
  UNSAFE,
  buildIdeasPrompt,
  cleanIdeas,
} from './keyword-ideas';
import {
  KEYWORDS_SHOWN,
  PLATFORM_GUIDES,
  buildKeywordPrompt,
  buildReviewPrompt,
} from './keyword-research.prompt';
import {
  applyReview,
  cleanDescription,
  cleanKeywords,
  cleanTitle,
  isCoveredBy,
  pickKeywords,
  topKeywords,
} from './keyword-rules';

/** Text in, text out. Override with KEYWORD_RESEARCH_MODEL; it must be a Gemini 3 model (thinkingLevel). */
const MODEL = process.env.KEYWORD_RESEARCH_MODEL || 'gemini-3.1-flash-lite';

const SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    productWords: { type: Type.ARRAY, items: { type: Type.STRING } },
    hindiWords: { type: Type.ARRAY, items: { type: Type.STRING } },
    keywords: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          keyword: { type: Type.STRING },
          group: { type: Type.STRING, enum: [...KEYWORD_GROUPS] },
        },
        required: ['keyword', 'group'],
      },
    },
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    questions: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'productWords',
    'hindiWords',
    'keywords',
    'title',
    'description',
    'questions',
  ],
  propertyOrdering: [
    'productWords',
    'hindiWords',
    'keywords',
    'title',
    'description',
    'questions',
  ],
};

const REVIEW_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    reviews: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          n: { type: Type.INTEGER },
          sameProduct: { type: Type.BOOLEAN },
          true: { type: Type.BOOLEAN },
          typed: { type: Type.INTEGER },
        },
        required: ['n', 'sameProduct', 'true', 'typed'],
      },
    },
    title: { type: Type.STRING },
    description: { type: Type.STRING },
  },
  required: ['reviews', 'title', 'description'],
};

const TOP_SHOWN = 5;

interface RawReview {
  reviews?: unknown;
  title?: unknown;
  description?: unknown;
}

interface RawResearch {
  productWords?: unknown;
  hindiWords?: unknown;
  keywords?: unknown;
  title?: unknown;
  description?: unknown;
  questions?: unknown;
}

@Injectable()
export class KeywordResearchService {
  constructor(private readonly gemini: GeminiClient) {}

  /** Searches around one typed word, in groups. 422 when it is not something a marketplace sells. */
  async ideas(
    userId: string,
    dto: KeywordIdeasDto,
  ): Promise<KeywordIdeasReply> {
    // An unsafe word never reaches the model.
    const raw = UNSAFE.test(dto.keyword)
      ? null
      : await this.ask<unknown>(userId, buildIdeasPrompt(dto), IDEAS_SCHEMA);
    const reply = cleanIdeas(raw, dto.keyword);
    if (!reply.total)
      throw new UnprocessableEntityException({
        code: 'NO_KEYWORDS',
        message: 'No keywords found for this word',
      });
    return reply;
  }

  async research(
    userId: string,
    dto: ResearchKeywordsDto,
  ): Promise<KeywordResearchResponse> {
    const links = (dto.competitorUrls ?? []).filter((link) => link.trim());
    const names = links.map(productNameFromLink);
    const competitorNames = names.filter((name): name is string => !!name);
    const sellerText = `${dto.name} ${dto.category} ${dto.description}`;

    const raw = await this.ask(
      userId,
      buildKeywordPrompt(dto, competitorNames),
    );
    let keywords = cleanKeywords(raw.keywords, sellerText, raw);
    if (keywords.length < KEYWORDS_SHOWN) {
      // One more try for the missing ones. A short honest list is still better than none.
      const more = await this.ask(
        userId,
        buildKeywordPrompt(
          dto,
          competitorNames,
          keywords.map((k) => k.keyword),
        ),
      ).catch(() => null);
      keywords = cleanKeywords(
        more?.keywords,
        sellerText,
        { productWords: raw.productWords, hindiWords: more?.hindiWords },
        keywords,
      );
    }
    if (!keywords.length)
      throw new ServiceUnavailableException(
        'Keyword research is temporarily unavailable',
      );

    // A failed review must not cost the seller the list: it has already passed the rules.
    const text = (value: unknown): string =>
      typeof value === 'string' ? value : '';
    const review = await this.ask<RawReview>(
      userId,
      buildReviewPrompt(
        dto,
        keywords.map((k) => k.keyword),
        text(raw.title),
        text(raw.description),
      ),
      REVIEW_SCHEMA,
    ).catch(() => null);
    const passed = applyReview(keywords, review?.reviews);
    const best = pickKeywords(
      passed.length ? passed : keywords,
      KEYWORDS_SHOWN,
    );

    // The seller may paste these as they are, so guesses are taken out.
    const maxChars = PLATFORM_GUIDES[dto.platform].titleChars;
    const title =
      cleanTitle(review?.title, sellerText, maxChars) ||
      cleanTitle(raw.title, sellerText, maxChars);
    return {
      keywords: best.map(({ keyword, group }) => ({
        keyword,
        group,
        inTitle: isCoveredBy(keyword, title),
      })),
      top: topKeywords(
        best,
        sellerText,
        dto.category,
        raw.productWords,
        TOP_SHOWN,
      ),
      title,
      description:
        cleanDescription(review?.description, sellerText) ||
        cleanDescription(raw.description, sellerText),
      questions: (Array.isArray(raw.questions) ? raw.questions : [])
        .filter((q): q is string => typeof q === 'string' && !!q.trim())
        .slice(0, 3),
      competitorsUsed: competitorNames.length,
      competitorsSkipped: links.filter((_, i) => !names[i]),
    };
  }

  private ask<T = RawResearch>(
    userId: string,
    prompt: string,
    schema = SCHEMA,
  ): Promise<T> {
    return this.gemini.generateJson<T>(
      prompt,
      schema,
      { userId, feature: 'keyword_research' },
      {
        model: MODEL,
        thinkingLevel: ThinkingLevel.LOW,
        // Google advises leaving Gemini 3 at 1.0.
        temperature: 1,
        maxOutputTokens: 6000,
      },
    );
  }
}
