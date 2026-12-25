import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export const AI_USAGE_DAYS = [7, 30, 90] as const;

export class AiUsageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsIn(AI_USAGE_DAYS)
  days?: (typeof AI_USAGE_DAYS)[number];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page?: number;
}
