import { Column, DataType, Model, Table } from 'sequelize-typescript';
import type {
  CrossSellService,
  CrossSellStatus,
} from '../cross-sell.constants';

/**
 * A side project the team built and billed outside the Rocket Listing plans (a client's website, a POS, an app).
 * Entered by hand in the admin panel. Amounts are paise, like every other amount in this API.
 */
@Table({ tableName: 'cross_sell_deals', timestamps: true })
export class CrossSellDeal extends Model {
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  crossSellDealId: string;

  @Column({ type: DataType.STRING(120), allowNull: false })
  clientName: string;

  /** The client's site, e.g. "dotgol.in". */
  @Column({ type: DataType.STRING(255), allowNull: true })
  website: string | null;

  /** What was built, e.g. "Website + POS system". */
  @Column({ type: DataType.STRING(160), allowNull: false })
  project: string;

  @Column({
    type: DataType.ARRAY(DataType.STRING(32)),
    allowNull: false,
    defaultValue: [],
  })
  services: CrossSellService[];

  /** Paise: the agreed price. */
  @Column({ type: DataType.INTEGER, allowNull: false })
  amount: number;

  /** Paise received so far. */
  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  received: number;

  @Column({
    type: DataType.STRING(16),
    allowNull: false,
    defaultValue: 'in_progress',
  })
  status: CrossSellStatus;

  /** YYYY-MM-DD the deal was agreed. */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  wonAt: string;

  /** YYYY-MM-DD money last came in. */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  paidAt: string | null;

  @Column({ type: DataType.STRING(120), allowNull: true })
  contactName: string | null;

  @Column({ type: DataType.STRING(20), allowNull: true })
  contactPhone: string | null;

  @Column({ type: DataType.STRING(254), allowNull: true })
  contactEmail: string | null;

  /** A screenshot or logo of the delivered work. */
  @Column({ type: DataType.STRING(500), allowNull: true })
  imageUrl: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  notes: string | null;
}
