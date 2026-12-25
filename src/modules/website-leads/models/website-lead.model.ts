import { Column, DataType, Model, Table } from 'sequelize-typescript';

export enum WebsiteLeadStatus {
  NEW = 'new',
  CONTACTED = 'contacted',
  CLOSED = 'closed',
}

/** A visitor who asked to be called about having their own website built. They need not be signed in. */
@Table({ tableName: 'website_leads', timestamps: true })
export class WebsiteLead extends Model {
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  websiteLeadId: string;

  @Column({ type: DataType.STRING(120), allowNull: false })
  name: string;

  /** "+91" and 10 digits. */
  @Column({ type: DataType.STRING(20), allowNull: false })
  mobileNumber: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  message: string | null;

  /** The page the form was sent from. */
  @Column({ type: DataType.STRING(255), allowNull: true })
  sourcePath: string | null;

  @Column({
    type: DataType.STRING(16),
    allowNull: false,
    defaultValue: WebsiteLeadStatus.NEW,
  })
  status: WebsiteLeadStatus;
}
