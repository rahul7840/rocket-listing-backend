import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { AxtonInquiryStatus } from '../models/axton-contact-inquiry.model';

export class ListContactInquiriesQueryDto {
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
  @IsIn(Object.values(AxtonInquiryStatus))
  status?: AxtonInquiryStatus;

  /** Matches the name, email, company or website. */
  @IsOptional()
  @IsString()
  search?: string;
}
