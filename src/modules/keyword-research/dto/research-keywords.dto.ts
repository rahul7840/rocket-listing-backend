import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export const KEYWORD_PLATFORMS = [
  'meesho',
  'flipkart',
  'amazon',
  'myntra',
] as const;
export type KeywordPlatform = (typeof KEYWORD_PLATFORMS)[number];

export const MAX_COMPETITOR_URLS = 2;

export class ResearchKeywordsDto {
  @IsIn(KEYWORD_PLATFORMS)
  platform: KeywordPlatform;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  category: string;

  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  description: string;

  /** Optional. Only the product name written inside the link is used; the page is never opened. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_COMPETITOR_URLS)
  @IsString({ each: true })
  @MaxLength(1000, { each: true })
  competitorUrls?: string[];
}
