import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Between } from 'typeorm';
import {
  LeaveRequest,
  LeaveRequestStatus,
} from '../../entities/leave-request.entity';
import { ApprovalRecord, ApprovalAction } from '../../entities/approval-record.entity';
import { Employee } from '../../entities/employee.entity';
import { TodoReminder, TodoType, TodoPriority, TodoStatus } from '../../entities/todo-reminder.entity';
import {
  ApproveLeaveRequestDto,
  RejectLeaveRequestDto,
  TransferApprovalDto,
  QueryPendingApprovalDto,
  QueryApprovalHistoryDto,
} from './dto/approval.dto';
import {
  createPaginatedResponse,
  PaginatedResponseDto,
} from '../../common/dto/common.dto';
import { LeaveBalanceService } from '../leave-balance/leave-balance.service';
import { AuditService } from '../../common/services/audit.service';

@Injectable()
export class ApprovalService {
  constructor(
    @InjectRepository(LeaveRequest)
    private readonly leaveRequestRepository: Repository<LeaveRequest>,
    @InjectRepository(ApprovalRecord)
    private readonly approvalRecordRepository: Repository<ApprovalRecord>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(TodoReminder)
    private readonly todoReminderRepository: Repository<TodoReminder>,
    @Inject(forwardRef(() => LeaveBalanceService))
    private readonly leaveBalanceService: LeaveBalanceService,
    private readonly auditService: AuditService,
  ) {}

  async approveLeaveRequest(
    dto: ApproveLeaveRequestDto,
    operatorId?: string,
    operatorName?: string,
    clientIp?: string,
  ): Promise<LeaveRequest> {
    const request = await this.leaveRequestRepository.findOne({
      where: { id: dto.requestId },
      relations: ['employee', 'approver'],
    });
    if (!request) {
      throw new NotFoundException('请假申请不存在');
    }

    if (request.status !== LeaveRequestStatus.PENDING_APPROVAL) {
      throw new BadRequestException('当前申请状态不允许审批');
    }

    if (operatorId && request.approverId !== operatorId) {
      throw new ForbiddenException('您不是该申请的审批人，无权审批');
    }

    const approver = await this.employeeRepository.findOne({ where: { id: operatorId || request.approverId } });
    const approverName = operatorName || approver?.name || request.approver?.name || '审批人';

    await this.leaveBalanceService.deductBalance(
      request.employeeId,
      request.leaveType,
      request.totalDays,
      request.id,
      operatorId,
      approverName,
      request.startDate.getFullYear(),
    );

    const oldValue = { ...request };
    request.status = LeaveRequestStatus.APPROVED;
    request.approvedAt = new Date();
    request.balanceDeducted = true;
    const saved = await this.leaveRequestRepository.save(request);

    await this.createApprovalRecord(
      request.id,
      operatorId || request.approverId,
      approverName,
      ApprovalAction.APPROVE,
      dto.approvalComment,
      dto.approvalOrder || 1,
    );

    await this.markTodoAsProcessed(request.approverId, request.id, TodoType.LEAVE_APPROVAL);

    await this.createTodoReminder({
      userId: request.employeeId,
      type: TodoType.LEAVE_APPROVED,
      priority: TodoPriority.HIGH,
      title: '请假申请已通过',
      content: `您的请假申请（单号：${request.requestNo}）已被${approverName}批准。`,
      leaveRequestId: request.id,
      relatedData: { requestNo: request.requestNo, approverName },
    });

    await this.auditService.logStatusChange(
      'LeaveRequest',
      saved.id,
      oldValue.status,
      saved.status,
      `审批通过：${dto.approvalComment}`,
      operatorId,
      approverName,
      clientIp,
    );

    return saved;
  }

  async rejectLeaveRequest(
    dto: RejectLeaveRequestDto,
    operatorId?: string,
    operatorName?: string,
    clientIp?: string,
  ): Promise<LeaveRequest> {
    const request = await this.leaveRequestRepository.findOne({
      where: { id: dto.requestId },
      relations: ['employee', 'approver'],
    });
    if (!request) {
      throw new NotFoundException('请假申请不存在');
    }

    if (request.status !== LeaveRequestStatus.PENDING_APPROVAL) {
      throw new BadRequestException('当前申请状态不允许审批');
    }

    if (operatorId && request.approverId !== operatorId) {
      throw new ForbiddenException('您不是该申请的审批人，无权审批');
    }

    const approver = await this.employeeRepository.findOne({ where: { id: operatorId || request.approverId } });
    const approverName = operatorName || approver?.name || request.approver?.name || '审批人';

    await this.leaveBalanceService.unfreezeBalance(
      request.employeeId,
      request.leaveType,
      request.totalDays,
      request.startDate.getFullYear(),
    );

    const oldValue = { ...request };
    request.status = LeaveRequestStatus.REJECTED;
    request.approvedAt = new Date();
    const saved = await this.leaveRequestRepository.save(request);

    await this.createApprovalRecord(
      request.id,
      operatorId || request.approverId,
      approverName,
      ApprovalAction.REJECT,
      dto.approvalComment,
      dto.approvalOrder || 1,
    );

    await this.markTodoAsProcessed(request.approverId, request.id, TodoType.LEAVE_APPROVAL);

    await this.createTodoReminder({
      userId: request.employeeId,
      type: TodoType.LEAVE_REJECTED,
      priority: TodoPriority.HIGH,
      title: '请假申请被拒绝',
      content: `您的请假申请（单号：${request.requestNo}）被${approverName}拒绝，原因：${dto.approvalComment}`,
      leaveRequestId: request.id,
      relatedData: { requestNo: request.requestNo, approverName, rejectReason: dto.approvalComment },
    });

    await this.auditService.logStatusChange(
      'LeaveRequest',
      saved.id,
      oldValue.status,
      saved.status,
      `审批拒绝：${dto.approvalComment}`,
      operatorId,
      approverName,
      clientIp,
    );

    return saved;
  }

  async transferApproval(
    dto: TransferApprovalDto,
    operatorId?: string,
    operatorName?: string,
    clientIp?: string,
  ): Promise<LeaveRequest> {
    const request = await this.leaveRequestRepository.findOne({
      where: { id: dto.requestId },
      relations: ['employee', 'approver'],
    });
    if (!request) {
      throw new NotFoundException('请假申请不存在');
    }

    if (request.status !== LeaveRequestStatus.PENDING_APPROVAL) {
      throw new BadRequestException('当前申请状态不允许转批');
    }

    if (operatorId && request.approverId !== operatorId) {
      throw new ForbiddenException('您不是该申请的审批人，无权转批');
    }

    const targetApprover = await this.employeeRepository.findOne({
      where: { id: dto.targetApproverId },
    });
    if (!targetApprover) {
      throw new NotFoundException('转批目标审批人不存在');
    }

    const oldApproverId = request.approverId;
    const approverName = operatorName || request.approver?.name || '审批人';
    const oldValue = { ...request };

    request.approverId = dto.targetApproverId;
    const saved = await this.leaveRequestRepository.save(request);

    await this.createApprovalRecord(
      request.id,
      operatorId || oldApproverId,
      approverName,
      ApprovalAction.TRANSFER,
      `转批给${targetApprover.name}：${dto.approvalComment}`,
      1,
    );

    await this.markTodoAsProcessed(oldApproverId, request.id, TodoType.LEAVE_APPROVAL);

    await this.createTodoReminder({
      userId: dto.targetApproverId,
      type: TodoType.LEAVE_APPROVAL,
      priority: TodoPriority.HIGH,
      title: '新的转批请假审批待处理',
      content: `${approverName}将${request.employee?.name || '员工'}的请假申请（单号：${request.requestNo}）转批给您审批，请及时处理。`,
      leaveRequestId: request.id,
      relatedData: { requestNo: request.requestNo, transferredFrom: approverName },
    });

    await this.auditService.logChange({
      entityType: 'LeaveRequest',
      entityId: saved.id,
      changeType: 'update' as any,
      operatorId,
      operatorName: approverName,
      fieldName: 'approverId',
      oldValue: oldApproverId,
      newValue: dto.targetApproverId,
      changeReason: `转批：${dto.approvalComment}`,
      clientIp,
    });

    return saved;
  }

  async getPendingApprovals(
    query: QueryPendingApprovalDto,
  ): Promise<PaginatedResponseDto<LeaveRequest>> {
    const {
      page = 1,
      pageSize = 20,
      approverId,
      status = LeaveRequestStatus.PENDING_APPROVAL,
      employeeName,
      departmentId,
      submittedFrom,
      submittedTo,
    } = query;

    const queryBuilder = this.leaveRequestRepository.createQueryBuilder('lr');
    queryBuilder.leftJoinAndSelect('lr.employee', 'employee');
    queryBuilder.leftJoinAndSelect('employee.department', 'department');

    queryBuilder.where('lr.status = :status', { status });

    if (approverId) {
      queryBuilder.andWhere('lr.approverId = :approverId', { approverId });
    }
    if (employeeName) {
      queryBuilder.andWhere('employee.name LIKE :employeeName', { employeeName: `%${employeeName}%` });
    }
    if (departmentId) {
      queryBuilder.andWhere('department.id = :departmentId', { departmentId });
    }
    if (submittedFrom) {
      queryBuilder.andWhere('lr.submittedAt >= :submittedFrom', { submittedFrom: new Date(submittedFrom) });
    }
    if (submittedTo) {
      queryBuilder.andWhere('lr.submittedAt <= :submittedTo', {
        submittedTo: new Date(submittedTo + ' 23:59:59'),
      });
    }

    queryBuilder.orderBy('lr.submittedAt', 'ASC');
    queryBuilder.skip((page - 1) * pageSize).take(pageSize);

    const [list, total] = await queryBuilder.getManyAndCount();
    return createPaginatedResponse(list, total, page, pageSize);
  }

  async getApprovalHistory(
    query: QueryApprovalHistoryDto,
  ): Promise<PaginatedResponseDto<ApprovalRecord>> {
    const { page = 1, pageSize = 20, approverId, action, leaveRequestId } = query;

    const queryBuilder = this.approvalRecordRepository.createQueryBuilder('ar');
    queryBuilder.leftJoinAndSelect('ar.leaveRequest', 'leaveRequest');
    queryBuilder.leftJoinAndSelect('leaveRequest.employee', 'employee');

    if (approverId) {
      queryBuilder.where('ar.approverId = :approverId', { approverId });
    }
    if (action) {
      queryBuilder.andWhere('ar.action = :action', { action });
    }
    if (leaveRequestId) {
      queryBuilder.andWhere('ar.leaveRequestId = :leaveRequestId', { leaveRequestId });
    }

    queryBuilder.orderBy('ar.actionAt', 'DESC');
    queryBuilder.skip((page - 1) * pageSize).take(pageSize);

    const [list, total] = await queryBuilder.getManyAndCount();
    return createPaginatedResponse(list, total, page, pageSize);
  }

  async getApprovalStatistics(approverId: string): Promise<{
    pending: number;
    approvedToday: number;
    rejectedToday: number;
    transferredToday: number;
    totalProcessed: number;
  }> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const pending = await this.leaveRequestRepository.count({
      where: { approverId, status: LeaveRequestStatus.PENDING_APPROVAL },
    });

    const todayRecords = await this.approvalRecordRepository.find({
      where: {
        approverId,
        actionAt: Between(today, tomorrow) as any,
      },
    });

    const approvedToday = todayRecords.filter((r) => r.action === ApprovalAction.APPROVE).length;
    const rejectedToday = todayRecords.filter((r) => r.action === ApprovalAction.REJECT).length;
    const transferredToday = todayRecords.filter((r) => r.action === ApprovalAction.TRANSFER).length;

    const totalProcessed = await this.approvalRecordRepository.count({
      where: {
        approverId,
        action: In([ApprovalAction.APPROVE, ApprovalAction.REJECT, ApprovalAction.TRANSFER]),
      },
    });

    return {
      pending,
      approvedToday,
      rejectedToday,
      transferredToday,
      totalProcessed,
    };
  }

  private async createApprovalRecord(
    leaveRequestId: string,
    approverId: string,
    approverName: string,
    action: ApprovalAction,
    comment: string,
    order: number,
  ): Promise<void> {
    const record = this.approvalRecordRepository.create({
      leaveRequestId,
      approverId,
      approverName,
      action,
      approvalComment: comment,
      actionAt: new Date(),
      approvalOrder: order,
    });
    await this.approvalRecordRepository.save(record);
  }

  private async createTodoReminder(params: {
    userId: string;
    type: TodoType;
    priority: TodoPriority;
    title: string;
    content: string;
    leaveRequestId?: string;
    relatedData?: Record<string, any>;
  }): Promise<void> {
    const todo = this.todoReminderRepository.create({
      ...params,
      pushedAt: new Date(),
    });
    await this.todoReminderRepository.save(todo);
  }

  private async markTodoAsProcessed(
    userId: string,
    leaveRequestId: string,
    type: TodoType,
  ): Promise<void> {
    await this.todoReminderRepository.update(
      { userId, leaveRequestId, type },
      { status: TodoStatus.PROCESSED, processedAt: new Date() },
    );
  }
}
