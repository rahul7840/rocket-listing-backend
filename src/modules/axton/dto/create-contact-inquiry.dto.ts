import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  AXTON_BUDGET_RANGES,
  AXTON_MAX_CUSTOM_BUDGET,
  AXTON_MIN_CUSTOM_BUDGET,
  AXTON_TIMELINES,
  type AxtonBudgetRange,
  type AxtonTimeline,
} from '../axton.constants';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** What the Axton site's contact form sends. */
export class CreateContactInquiryDto {
  @ApiProperty({ example: 'Asha Verma' })
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name: string;

  @ApiProperty({ example: 'asha@acme.com' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  email: string;

  @ApiProperty({ example: 'Acme Logistics' })
  @Transform(trim)
  @IsString()
  @Length(1, 160)
  company: string;

  @ApiPropertyOptional({ example: 'acme.com' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  website?: string;

  @ApiProperty({
    example: 'Our team copies orders from email into the ERP by hand.',
    description: 'What are you trying to automate?',
  })
  @Transform(trim)
  @IsString()
  @Length(5, 5000)
  message: string;

  @ApiProperty({ enum: AXTON_BUDGET_RANGES })
  @IsIn([...AXTON_BUDGET_RANGES])
  budgetRange: AxtonBudgetRange;

  @ApiPropertyOptional({
    example: 15000,
    description: `US dollars; required (min ${AXTON_MIN_CUSTOM_BUDGET}) when budgetRange is "custom", ignored otherwise`,
  })
  @ValidateIf((o: CreateContactInquiryDto) => o.budgetRange === 'custom')
  @Type(() => Number)
  @IsNumber(
    { allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 },
    { message: 'Enter the custom budget as a number' },
  )
  @Min(AXTON_MIN_CUSTOM_BUDGET, {
    message: `The custom budget must be at least $${AXTON_MIN_CUSTOM_BUDGET.toLocaleString('en-US')}`,
  })
  @Max(AXTON_MAX_CUSTOM_BUDGET)
  customBudget?: number;

  @ApiProperty({ enum: AXTON_TIMELINES })
  @IsIn([...AXTON_TIMELINES])
  timeline: AxtonTimeline;
}
