import { Column, DataType, HasMany, Model, Table } from 'sequelize-typescript';
import { Recording } from '../../recordings/models/recording.model';
import { Template } from '../../templates/models/template.model';
import { UserSubscription } from '../../subscriptions/models/user-subscription.model';

@Table({ tableName: 'users', timestamps: true })
export class User extends Model {
  @Column({
    type: DataType.UUID,
    defaultValue: DataType.UUIDV4,
    primaryKey: true,
  })
  userId: string;

  @Column({ type: DataType.STRING, unique: true, allowNull: false })
  googleId: string;

  @Column({ type: DataType.STRING, unique: true, allowNull: false })
  email: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  displayName: string | null;

  /** TEXT, not varchar(255): Google picture URLs can be longer than 255 characters. */
  @Column({ type: DataType.TEXT, allowNull: true })
  photoUrl: string | null;

  /** "+91" and 10 digits: asked for in the extension after sign-in, else the Razorpay payer's number. */
  @Column({ type: DataType.STRING(20), allowNull: true, defaultValue: null })
  mobileNumber: string | null;

  @Column({ type: DataType.DATE, allowNull: true })
  lastLoginAt: Date | null;

  /** Last authenticated request, throttled - see AuthService.touchLastActive. */
  @Column({ type: DataType.DATE, allowNull: true })
  lastActiveAt: Date | null;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: true })
  isActive: boolean;

  @HasMany(() => Recording)
  recordings: Recording[];

  @HasMany(() => Template)
  templates: Template[];

  @HasMany(() => UserSubscription)
  subscriptions: UserSubscription[];
}
