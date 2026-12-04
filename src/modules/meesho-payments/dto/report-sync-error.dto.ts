import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MeeshoSyncLogKind } from '../models/meesho-payment-sync-log.model';

/** A sync that failed in the extension, before or instead of sending data. */
export class ReportSyncErrorDto {
  @IsIn(['payments', 'details'])
  kind: MeeshoSyncLogKind;

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  message: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'paymentDate must be yyyy-mm-dd' })
  paymentDate?: string;
}
