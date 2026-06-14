import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Employee } from './employee.entity';
import { LeaveRequest } from './leave-request.entity';
import { LeaveType } from './leave-balance.entity';

export enum BalanceChangeReason {
  GRANT = 'grant',
  USE = 'use',
  REFUND = 'refund',
  ADJUST = 'adjust',
  EXPIRE = 'expire',
  UNFREEZE = 'unfreeze',
  FREEZE = 'freeze',
}

@Entity('balance_change_records')
@Index(['employeeId', 'leaveType'])
export class BalanceChangeRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Employee, { nullable: false, onDelete: 'CASCADE' })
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
    enum: BalanceChangeReason,
  })
  changeReason: BalanceChangeReason;

  @Column({ name: 'change_days', type: 'decimal', precision: 6, scale: 1 })
  changeDays: number;

  @Column({ name: 'balance_before', type: 'decimal', precision: 6, scale: 1 })
  balanceBefore: number;

  @Column({ name: 'balance_after', type: 'decimal', precision: 6, scale: 1 })
  balanceAfter: number;

  @ManyToOne(() => LeaveRequest, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'leave_request_id' })
  leaveRequest: LeaveRequest;

  @Column({ name: 'leave_request_id', nullable: true })
  leaveRequestId: string;

  @Column({ name: 'operator_id', nullable: true })
  operatorId: string;

  @Column({ name: 'operator_name', length: 50, nullable: true })
  operatorName: string;

  @Column({ length: 500, nullable: true })
  remark: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
