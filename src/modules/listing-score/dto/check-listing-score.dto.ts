import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** One Listing Score check from the extension: which listing, and the score the card worked out. */
export class CheckListingScoreDto {
  @IsString()
  @MaxLength(200)
  listingKey: string;

  @IsInt()
  @Min(0)
  @Max(100)
  score: number;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  productId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  category?: string;

  @IsOptional()
  @IsIn(['edit', 'add'])
  pageKind?: 'edit' | 'add';
}
