import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Employee } from './employee.entity';

export enum LeaveType {
  ANNUAL = 'annual',
  COMPENSATORY = 'compensatory',
  SICK = 'sick',
  PERSONAL = 'personal',
  MATERNITY = 'maternity',
  PATERNITY = 'paternity',
  BEREAVEMENT = 'bereavement',
  MARRIAGE = 'marriage',
  OTHER = 'other',
}

@Entity('leave_balances')
@Index(['employeeId', 'leaveType', 'year'], { unique: true })
export class LeaveBalance {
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

  @Column({ type: 'int' })
  year: number;

  @Column({ name: 'total_days', type: 'decimal', precision: 6, scale: 1, default: 0 })
  totalDays: number;

  @Column({ name: 'used_days', type: 'decimal', precision: 6, scale: 1, default: 0 })
  usedDays: number;

  @Column({ name: 'frozen_days', type: 'decimal', precision: 6, scale: 1, default: 0 })
  frozenDays: number;

  @Column({ name: 'expired_days', type: 'decimal', precision: 6, scale: 1, default: 0 })
  expiredDays: number;

  @Column({ type: 'decimal', precision: 6, scale: 1, default: 0 })
  remainingDays: number;

  @Column({ name: 'grant_date', type: 'date', nullable: true })
  grantDate: Date;

  @Column({ name: 'expire_date', type: 'date', nullable: true })
  expireDate: Date;

  @Column({ length: 500, nullable: true })
  remark: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
