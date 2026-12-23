import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  HasMany,
  Model,
  Table,
} from 'sequelize-typescript';
import { User } from '../../users/models/user.model';
import { TeamMember } from './team-member.model';

/** An Ultra seller's team. One per owner. */
@Table({ tableName: 'teams', timestamps: true })
export class Team extends Model {
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  teamId: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false, unique: true })
  ownerUserId: string;

  @BelongsTo(() => User)
  owner: User;

  @Column({ type: DataType.STRING(60), allowNull: false })
  name: string;

  @HasMany(() => TeamMember)
  members: TeamMember[];
}
