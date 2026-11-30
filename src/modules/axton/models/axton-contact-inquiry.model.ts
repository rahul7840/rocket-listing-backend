import { Column, DataType, Model, Table } from 'sequelize-typescript';

export enum AxtonInquiryStatus {
  NEW = 'new',
  CONTACTED = 'contacted',
  CLOSED = 'closed',
}

/**
 * One message sent from the contact form on the Axton site (axton-core-logic). Visitors are not
 * signed in, so the row carries everything needed to reply. Lives in the `axton` schema, apart
 * from the Rocket Listing tables.
 */
@Table({
  tableName: 'contact_inquiries',
  schema: 'axton',
  timestamps: true,
})
export class AxtonContactInquiry extends Model {
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  inquiryId: string;

  @Column({ type: DataType.STRING(120), allowNull: false })
  name: string;

  /** Stored lower-case. */
  @Column({ type: DataType.STRING(254), allowNull: false })
  email: string;

  @Column({ type: DataType.STRING(160), allowNull: false })
  company: string;

  @Column({ type: DataType.STRING(255), allowNull: true })
  website: string | null;

  /** "What are you trying to automate?" */
  @Column({ type: DataType.TEXT, allowNull: false })
  message: string;

  /** One of AXTON_BUDGET_RANGES. */
  @Column({ type: DataType.STRING(32), allowNull: false })
  budgetRange: string;

  /** US dollars; only when budgetRange is "custom". Postgres DECIMAL comes back as a string. */
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: true })
  customBudget: string | null;

  /** One of AXTON_TIMELINES. */
  @Column({ type: DataType.STRING(32), allowNull: false })
  timeline: string;

  @Column({
    type: DataType.STRING(16),
    allowNull: false,
    defaultValue: AxtonInquiryStatus.NEW,
  })
  status: AxtonInquiryStatus;

  @Column({ type: DataType.STRING(64), allowNull: true })
  ipAddress: string | null;

  @Column({ type: DataType.STRING(512), allowNull: true })
  userAgent: string | null;
}
