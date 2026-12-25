import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  FOLLOW_UP_FILTERS,
  LEAD_STATUSES,
  SALES_CHANNELS,
  SALES_INTERESTS,
  SALES_RESPONSES,
  type FollowUpFilter,
  type LeadStatus,
  type SalesChannel,
  type SalesInterest,
  type SalesResponse,
} from '../sales.constants';

/** Optional text: blank means "not given" and is stored as null. */
const blankToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

export class CreateSalesLogDto {
  @ApiProperty({ enum: SALES_RESPONSES })
  @IsIn(SALES_RESPONSES)
  response: SalesResponse;

  @ApiProperty({ enum: SALES_CHANNELS })
  @IsIn(SALES_CHANNELS)
  channel: SalesChannel;

  @ApiProperty({ enum: SALES_INTERESTS, isArray: true })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(SALES_INTERESTS.length)
  @IsIn(SALES_INTERESTS, { each: true })
  interests: SalesInterest[];

  @ApiPropertyOptional()
  @Transform(blankToNull)
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string | null;

  @ApiPropertyOptional({ example: '2026-12-30' })
  @Transform(blankToNull)
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'followUpOn must be a date (YYYY-MM-DD)',
  })
  @IsDateString({ strict: true }, { message: 'followUpOn is not a real date' })
  followUpOn?: string | null;

  @ApiPropertyOptional()
  @Transform(blankToNull)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  followUpNote?: string | null;

  /** Empty: the name of the signed-in admin. */
  @ApiPropertyOptional()
  @Transform(blankToNull)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  salesPerson?: string | null;
}

export class ListLeadsQueryDto {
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

  /** Matches the name, email or mobile number. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsIn(LEAD_STATUSES)
  status?: LeadStatus;

  @IsOptional()
  @IsIn(SALES_INTERESTS)
  interest?: SalesInterest;

  @IsOptional()
  @IsIn(FOLLOW_UP_FILTERS)
  followUp?: FollowUpFilter;
}

export class LatestLogsQueryDto {
  /** Comma separated: one page of the Users list. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',').filter(Boolean) : value,
  )
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  userIds: string[];
}
