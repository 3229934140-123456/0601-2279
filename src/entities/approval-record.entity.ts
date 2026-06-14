import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Employee } from './employee.entity';
import { LeaveRequest } from './leave-request.entity';

export enum ApprovalAction {
  SUBMIT = 'submit',
  APPROVE = 'approve',
  REJECT = 'reject',
  WITHDRAW = 'withdraw',
  CANCEL = 'cancel',
  TRANSFER = 'transfer',
}

@Entity('approval_records')
@Index(['leaveRequestId'])
export class ApprovalRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => LeaveRequest, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'leave_request_id' })
  leaveRequest: LeaveRequest;

  @Column({ name: 'leave_request_id' })
  leaveRequestId: string;

  @Column({ name: 'approval_order', type: 'int', default: 1 })
  approvalOrder: number;

  @ManyToOne(() => Employee, { nullable: false })
  @JoinColumn({ name: 'approver_id' })
  approver: Employee;

  @Column({ name: 'approver_id' })
  approverId: string;

  @Column({ name: 'approver_name', length: 50 })
  approverName: string;

  @Column({
    type: 'simple-enum',
    enum: ApprovalAction,
  })
  action: ApprovalAction;

  @Column({ name: 'approval_comment', length: 1000, nullable: true })
  approvalComment: string;

  @Column({ name: 'action_at', type: 'datetime' })
  actionAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
