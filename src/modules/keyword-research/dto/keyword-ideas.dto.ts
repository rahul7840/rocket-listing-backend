import { Transform } from 'class-transformer';
import { IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { KEYWORD_PLATFORMS, KeywordPlatform } from './research-keywords.dto';

export class KeywordIdeasDto {
  @IsIn(KEYWORD_PLATFORMS)
  platform: KeywordPlatform;

  /** What the seller types in one box, e.g. "kurti". Kept lower case with single spaces, so a repeat is recognised. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.toLowerCase().replace(/\s+/g, ' ').trim()
      : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  @Matches(/\p{L}/u, { message: 'keyword must contain a letter' })
  keyword: string;
}
