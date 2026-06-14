import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Employee } from './employee.entity';

export enum ScheduleShift {
  MORNING = 'morning',
  MIDDAY = 'midday',
  EVENING = 'evening',
  NIGHT = 'night',
  DAY_OFF = 'day_off',
  FLEXIBLE = 'flexible',
  CUSTOM = 'custom',
}

@Entity('employee_schedules')
@Index(['employeeId', 'date'], { unique: true })
export class EmployeeSchedule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Employee, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @Column({ name: 'employee_id' })
  employeeId: string;

  @Column({ type: 'date' })
  date: Date;

  @Column({
    type: 'simple-enum',
    enum: ScheduleShift,
    default: ScheduleShift.FLEXIBLE,
  })
  shift: ScheduleShift;

  @Column({ name: 'start_time', type: 'time', nullable: true })
  startTime: string;

  @Column({ name: 'end_time', type: 'time', nullable: true })
  endTime: string;

  @Column({ name: 'work_hours', type: 'decimal', precision: 4, scale: 1, default: 8 })
  workHours: number;

  @Column({ name: 'is_working_day', type: 'boolean', default: true })
  isWorkingDay: boolean;

  @Column({ length: 500, nullable: true })
  remark: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
