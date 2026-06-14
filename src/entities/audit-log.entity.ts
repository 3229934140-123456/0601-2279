import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

export enum AuditChangeType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  STATUS_CHANGE = 'status_change',
  BALANCE_ADJUST = 'balance_adjust',
}

@Entity('audit_logs')
@Index(['entityType', 'entityId'])
@Index(['operatorId'])
@Index(['createdAt'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'entity_type', length: 50 })
  entityType: string;

  @Column({ name: 'entity_id', length: 100 })
  entityId: string;

  @Column({
    type: 'simple-enum',
    enum: AuditChangeType,
  })
  changeType: AuditChangeType;

  @Column({ name: 'operator_id', length: 100, nullable: true })
  operatorId: string;

  @Column({ name: 'operator_name', length: 50, nullable: true })
  operatorName: string;

  @Column({ name: 'field_name', length: 100, nullable: true })
  fieldName: string;

  @Column({ name: 'old_value', type: 'text', nullable: true })
  oldValue: string;

  @Column({ name: 'new_value', type: 'text', nullable: true })
  newValue: string;

  @Column({ name: 'change_reason', length: 500, nullable: true })
  changeReason: string;

  @Column({ name: 'client_ip', length: 50, nullable: true })
  clientIp: string;

  @Column({ name: 'user_agent', length: 500, nullable: true })
  userAgent: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
