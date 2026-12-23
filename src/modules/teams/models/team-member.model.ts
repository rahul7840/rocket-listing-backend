import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  Model,
  Table,
} from 'sequelize-typescript';
import { User } from '../../users/models/user.model';
import { Team } from './team.model';

export enum TeamMemberStatus {
  /** Added by the owner; has not accepted yet. */
  INVITED = 'invited',
  /** Accepted: has Max through the team, and the owner sees their work. */
  ACTIVE = 'active',
  DECLINED = 'declined',
}

@Table({ tableName: 'team_members', timestamps: true })
export class TeamMember extends Model {
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  teamMemberId: string;

  @ForeignKey(() => Team)
  @Column({ type: DataType.UUID, allowNull: false })
  teamId: string;

  @BelongsTo(() => Team)
  team: Team;

  /** Lower case. The person joins by signing in with this Google account. */
  @Column({ type: DataType.STRING(254), allowNull: false })
  email: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(8), allowNull: false })
  avatar: string;

  @Column({
    type: DataType.STRING(16),
    allowNull: false,
    defaultValue: TeamMemberStatus.INVITED,
  })
  status: TeamMemberStatus;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true })
  userId: string | null;

  @BelongsTo(() => User)
  user: User | null;

  @Column({ type: DataType.DATE, allowNull: true })
  joinedAt: Date | null;
}
