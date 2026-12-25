import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { User } from '../users/models/user.model';

export type KeywordSearchKind = 'ideas' | 'product';

/** One keyword search a seller ran: the saved answer, and what the admin panel lists. */
@Table({ tableName: 'keyword_searches', timestamps: true })
export class KeywordSearch extends Model {
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  keywordSearchId: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  userId: string;

  @BelongsTo(() => User)
  user: User;

  @Column({ type: DataType.STRING(16), allowNull: false })
  kind: KeywordSearchKind;

  @Column({ type: DataType.STRING(16), allowNull: false })
  platform: string;

  /** The typed keyword, or the product name. */
  @Column({ type: DataType.STRING(200), allowNull: false })
  query: string;

  @Column({ type: DataType.STRING(64), allowNull: false })
  inputHash: string;

  @Column({ type: DataType.STRING(16), allowNull: false })
  status: 'done' | 'failed';

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  keywordsCount: number;

  @Column({ type: DataType.JSONB, allowNull: true })
  result: object | null;
}
