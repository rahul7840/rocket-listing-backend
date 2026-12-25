import {
  Column,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { User } from '../../users/models/user.model';
import type {
  SalesChannel,
  SalesInterest,
  SalesResponse,
} from '../sales.constants';

/** One contact (or try) with a user, written down in the admin panel. Only ever added; the newest is where things stand. */
@Table({ tableName: 'sales_contact_logs', timestamps: true })
export class SalesContactLog extends Model {
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  salesContactLogId: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  userId: string;

  @Column({ type: DataType.BOOLEAN, allowNull: false })
  contacted: boolean;

  @Column({ type: DataType.STRING(24), allowNull: false })
  response: SalesResponse;

  @Column({ type: DataType.STRING(16), allowNull: false })
  channel: SalesChannel;

  @Column({
    type: DataType.ARRAY(DataType.STRING(32)),
    allowNull: false,
    defaultValue: [],
  })
  interests: SalesInterest[];

  /** What the user said or asked for. */
  @Column({ type: DataType.TEXT, allowNull: true })
  notes: string | null;

  /** YYYY-MM-DD */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  followUpOn: string | null;

  @Column({ type: DataType.STRING(300), allowNull: true })
  followUpNote: string | null;

  /** Who spoke to the user, as text: sales people may share one admin login. */
  @Column({ type: DataType.STRING(120), allowNull: false })
  salesPerson: string;

  @Column({ type: DataType.UUID, allowNull: true })
  adminUserId: string | null;
}
