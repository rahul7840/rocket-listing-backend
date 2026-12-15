import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { User } from '../../users/models/user.model';

/**
 * One listing a user checked with the Listing Score card, per month: the usage record (the first check of a listing in
 * a month uses one of the plan's allowance) and the analytics trail (how often, first, latest and best score).
 */
@Table({ tableName: 'listing_score_checks', timestamps: true })
export class ListingScoreCheck extends Model {
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  listingScoreCheckId: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  userId: string;

  @BelongsTo(() => User)
  user: User;

  /** Meesho's product id on an edit page, else the form's page path. */
  @Column({ type: DataType.STRING(200), allowNull: false })
  listingKey: string;

  /** "2026-12" */
  @Column({ type: DataType.STRING(7), allowNull: false })
  periodKey: string;

  @Column({ type: DataType.STRING(64), allowNull: true })
  productId: string | null;

  @Column({ type: DataType.STRING(200), allowNull: true })
  category: string | null;

  /** edit | add */
  @Column({ type: DataType.STRING(16), allowNull: true })
  pageKind: string | null;

  @Column({ type: DataType.INTEGER, allowNull: false })
  score: number;

  @Column({ type: DataType.INTEGER, allowNull: false })
  firstScore: number;

  @Column({ type: DataType.INTEGER, allowNull: false })
  bestScore: number;

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 1 })
  checksCount: number;
}
