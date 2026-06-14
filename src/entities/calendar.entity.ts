import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

export enum CalendarType {
  WORKDAY = 'workday',
  WEEKEND = 'weekend',
  HOLIDAY = 'holiday',
  ADJUSTED_WORKDAY = 'adjusted_workday',
}

@Entity('calendar')
@Index(['date'], { unique: true })
export class Calendar {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'date', unique: true })
  date: Date;

  @Column({
    type: 'simple-enum',
    enum: CalendarType,
    default: CalendarType.WORKDAY,
  })
  type: CalendarType;

  @Column({ length: 100, nullable: true })
  name: string;

  @Column({ name: 'year', type: 'int' })
  year: number;

  @Column({ name: 'month', type: 'int' })
  month: number;

  @Column({ name: 'day', type: 'int' })
  day: number;

  @Column({ name: 'weekday', type: 'int', comment: '0-6, 0 is Sunday' })
  weekday: number;

  @Column({ name: 'is_weekend', type: 'boolean', default: false })
  isWeekend: boolean;

  @Column({ name: 'is_holiday', type: 'boolean', default: false })
  isHoliday: boolean;

  @Column({ name: 'is_workday', type: 'boolean', default: true })
  isWorkday: boolean;

  @Column({ length: 500, nullable: true })
  remark: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
