import { IsString, MaxLength } from 'class-validator';

/** The user's mobile number as typed; UsersService checks it is a real Indian mobile number. */
export class MobileNumberDto {
  @IsString()
  @MaxLength(20)
  mobileNumber: string;
}
