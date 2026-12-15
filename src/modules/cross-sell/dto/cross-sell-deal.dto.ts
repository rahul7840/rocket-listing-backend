import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  CROSS_SELL_MAX_AMOUNT,
  CROSS_SELL_SERVICES,
  CROSS_SELL_STATUSES,
  type CrossSellService,
  type CrossSellStatus,
} from '../cross-sell.constants';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Optional text: blank means "not given" and is stored as null. */
const blankToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** A deal as the admin panel's form sends it. Amounts in paise. */
export class CreateCrossSellDealDto {
  @ApiProperty({ example: 'Dotgol' })
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  clientName: string;

  @ApiPropertyOptional({ example: 'dotgol.in' })
  @Transform(blankToNull)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  website?: string | null;

  @ApiProperty({ example: 'Website + POS system' })
  @Transform(trim)
  @IsString()
  @Length(2, 160)
  project: string;

  @ApiProperty({
    example: ['website', 'pos'],
    enum: CROSS_SELL_SERVICES,
    isArray: true,
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(CROSS_SELL_SERVICES.length)
  @IsIn(CROSS_SELL_SERVICES, { each: true })
  services: CrossSellService[];

  @ApiProperty({ example: 4000000, description: 'Paise' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(CROSS_SELL_MAX_AMOUNT)
  amount: number;

  @ApiPropertyOptional({
    example: 4000000,
    description: 'Paise received so far',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(CROSS_SELL_MAX_AMOUNT)
  received?: number;

  @ApiPropertyOptional({ enum: CROSS_SELL_STATUSES })
  @IsOptional()
  @IsIn(CROSS_SELL_STATUSES)
  status?: CrossSellStatus;

  @ApiProperty({ example: '2026-12-01' })
  @Matches(DATE_ONLY, { message: 'wonAt must be a date (YYYY-MM-DD)' })
  wonAt: string;

  @ApiPropertyOptional({ example: '2026-12-10' })
  @Transform(blankToNull)
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'paidAt must be a date (YYYY-MM-DD)' })
  paidAt?: string | null;

  @ApiPropertyOptional()
  @Transform(blankToNull)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  contactName?: string | null;

  @ApiPropertyOptional()
  @Transform(blankToNull)
  @IsOptional()
  @IsString()
  @MaxLength(20)
  contactPhone?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }) => {
    const v = blankToNull({ value });
    return typeof v === 'string' ? v.toLowerCase() : v;
  })
  @IsOptional()
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  contactEmail?: string | null;

  @ApiPropertyOptional({
    description: 'A screenshot or logo of the work (http/https)',
  })
  @Transform(blankToNull)
  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'Image must be an http(s) link' },
  )
  @MaxLength(500)
  imageUrl?: string | null;

  @ApiPropertyOptional()
  @Transform(blankToNull)
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string | null;
}

export class UpdateCrossSellDealDto extends PartialType(
  CreateCrossSellDealDto,
) {}

export class ListCrossSellDealsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsIn(CROSS_SELL_STATUSES)
  status?: CrossSellStatus;

  /** Matches the client, project or website. */
  @IsOptional()
  @IsString()
  search?: string;
}
