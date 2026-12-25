import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { WebsiteLeadStatus } from '../models/website-lead.model';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** What the call-back form on the website sends. */
export class CreateWebsiteLeadDto {
  @ApiProperty({ example: 'Asha Verma' })
  @Transform(trim)
  @IsString()
  @Length(2, 120, { message: 'Enter your name.' })
  name: string;

  @ApiProperty({
    example: '98765 43210',
    description: 'As typed; the service checks it is an Indian mobile number',
  })
  @IsString()
  @MaxLength(30)
  mobileNumber: string;

  @ApiPropertyOptional({ example: 'I sell kurtis and want my own store.' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  message?: string;

  @ApiPropertyOptional({ example: '/blog/meesho-gst' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Matches(/^\/(?!\/)/, { message: 'sourcePath must be a path on the website' })
  sourcePath?: string;
}

export class ListWebsiteLeadsQueryDto {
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
  @IsIn(Object.values(WebsiteLeadStatus))
  status?: WebsiteLeadStatus;

  /** Matches the name or mobile number. */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}

export class UpdateWebsiteLeadDto {
  @IsIn(Object.values(WebsiteLeadStatus))
  status: WebsiteLeadStatus;
}
