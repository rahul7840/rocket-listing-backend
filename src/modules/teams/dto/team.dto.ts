import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { TEAM_AVATARS } from '../team.constants';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class TeamNameDto {
  @ApiProperty({ example: 'Surat listing team' })
  @Transform(trim)
  @IsString()
  @Length(1, 60, { message: 'Enter a team name (up to 60 characters)' })
  name: string;
}

export class AddTeamMemberDto {
  @ApiProperty({ example: 'asha@gmail.com' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  email: string;

  @ApiProperty({ example: 'Asha Verma' })
  @Transform(trim)
  @IsString()
  @Length(1, 60, { message: 'Enter a name (up to 60 characters)' })
  name: string;

  @ApiPropertyOptional({ enum: TEAM_AVATARS })
  @IsOptional()
  @IsIn(TEAM_AVATARS)
  avatar?: string;
}

/** The email is fixed: it decides who may join. Remove the person and add them again to change it. */
export class UpdateTeamMemberDto {
  @ApiPropertyOptional({ example: 'Asha Verma' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 60, { message: 'Enter a name (up to 60 characters)' })
  name?: string;

  @ApiPropertyOptional({ enum: TEAM_AVATARS })
  @IsOptional()
  @IsIn(TEAM_AVATARS)
  avatar?: string;
}

export const TEAM_ACTIVITY_DAYS = [7, 30, 90] as const;

export class TeamActivityQueryDto {
  @ApiPropertyOptional({ enum: TEAM_ACTIVITY_DAYS, default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsIn(TEAM_ACTIVITY_DAYS)
  days: number = 30;
}
