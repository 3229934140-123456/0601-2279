import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm';
import { Employee } from './employee.entity';
import { LeaveRequest } from './leave-request.entity';

export enum TodoType {
  LEAVE_APPROVAL = 'leave_approval',
  LEAVE_SUBMITTED = 'leave_submitted',
  LEAVE_APPROVED = 'leave_approved',
  LEAVE_REJECTED = 'leave_rejected',
  LEAVE_CANCELLED = 'leave_cancelled',
  BALANCE_LOW = 'balance_low',
  LEAVE_START = 'leave_start',
  LEAVE_END = 'leave_end',
}

export enum TodoPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}

export enum TodoStatus {
  UNREAD = 'unread',
  READ = 'read',
  PROCESSED = 'processed',
  DISMISSED = 'dismissed',
}

@Entity('todo_reminders')
@Index(['userId', 'status'])
@Index(['type'])
export class TodoReminder {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Employee, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Employee;

  @Column({ name: 'user_id' })
  userId: string;

  @Column({
    type: 'simple-enum',
    enum: TodoType,
  })
  type: TodoType;

  @Column({
    type: 'simple-enum',
    enum: TodoPriority,
    default: TodoPriority.MEDIUM,
  })
  priority: TodoPriority;

  @Column({
    type: 'simple-enum',
    enum: TodoStatus,
    default: TodoStatus.UNREAD,
  })
  status: TodoStatus;

  @Column({ length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  content: string;

  @ManyToOne(() => LeaveRequest, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'leave_request_id' })
  leaveRequest: LeaveRequest;

  @Column({ name: 'leave_request_id', nullable: true })
  leaveRequestId: string;

  @Column({ name: 'related_data', type: 'simple-json', nullable: true })
  relatedData: Record<string, any>;

  @Column({ name: 'pushed_at', type: 'datetime', nullable: true })
  pushedAt: Date;

  @Column({ name: 'read_at', type: 'datetime', nullable: true })
  readAt: Date;

  @Column({ name: 'processed_at', type: 'datetime', nullable: true })
  processedAt: Date;

  @Column({ name: 'expire_at', type: 'datetime', nullable: true })
  expireAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
