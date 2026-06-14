import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Index, OneToMany } from 'typeorm';
import { Employee } from './employee.entity';
import { LeaveType } from './leave-balance.entity';

export enum LeaveRequestStatus {
  DRAFT = 'draft',
  PENDING_APPROVAL = 'pending_approval',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  WITHDRAWN = 'withdrawn',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
}

export enum LeaveDurationType {
  FULL_DAY = 'full_day',
  MORNING_HALF = 'morning_half',
  AFTERNOON_HALF = 'afternoon_half',
}

@Entity('leave_requests')
@Index(['employeeId', 'startDate', 'endDate'])
export class LeaveRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'request_no', unique: true, length: 50 })
  requestNo: string;

  @ManyToOne(() => Employee, { nullable: false })
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @Column({ name: 'employee_id' })
  employeeId: string;

  @Column({
    type: 'simple-enum',
    enum: LeaveType,
  })
  leaveType: LeaveType;

  @Column({
    type: 'simple-enum',
    enum: LeaveDurationType,
    default: LeaveDurationType.FULL_DAY,
  })
  durationType: LeaveDurationType;

  @Column({ name: 'start_date', type: 'date' })
  startDate: Date;

  @Column({ name: 'end_date', type: 'date' })
  endDate: Date;

  @Column({ name: 'total_days', type: 'decimal', precision: 6, scale: 1 })
  totalDays: number;

  @Column({ length: 1000 })
  reason: string;

  @ManyToOne(() => Employee, { nullable: true })
  @JoinColumn({ name: 'approver_id' })
  approver: Employee;

  @Column({ name: 'approver_id', nullable: true })
  approverId: string;

  @Column({
    type: 'simple-enum',
    enum: LeaveRequestStatus,
    default: LeaveRequestStatus.DRAFT,
  })
  status: LeaveRequestStatus;

  @Column({ name: 'submitted_at', type: 'datetime', nullable: true })
  submittedAt: Date;

  @Column({ name: 'approved_at', type: 'datetime', nullable: true })
  approvedAt: Date;

  @Column({ name: 'withdrawn_at', type: 'datetime', nullable: true })
  withdrawnAt: Date;

  @Column({ name: 'cancelled_at', type: 'datetime', nullable: true })
  cancelledAt: Date;

  @Column({ name: 'cancel_reason', length: 500, nullable: true })
  cancelReason: string;

  @Column({ name: 'attachment_url', length: 500, nullable: true })
  attachmentUrl: string;

  @Column({ name: 'balance_deducted', type: 'boolean', default: false })
  balanceDeducted: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
