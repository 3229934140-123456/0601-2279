import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, In, IsNull, Not } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import {
  LeaveRequest,
  LeaveRequestStatus,
  LeaveDurationType,
} from '../../entities/leave-request.entity';
import { LeaveType } from '../../entities/leave-balance.entity';
import { Employee } from '../../entities/employee.entity';
import { ApprovalRecord, ApprovalAction } from '../../entities/approval-record.entity';
import { Calendar } from '../../entities/calendar.entity';
import { EmployeeSchedule } from '../../entities/employee-schedule.entity';
import { TodoReminder, TodoType, TodoPriority, TodoStatus } from '../../entities/todo-reminder.entity';
import {
  CreateLeaveRequestDto,
  SubmitLeaveRequestDto,
  WithdrawLeaveRequestDto,
  CancelLeaveRequestDto,
  QueryLeaveRequestDto,
  UpdateLeaveRequestDto,
  ValidateLeaveRequestDto,
} from './dto/leave-request.dto';
import {
  createPaginatedResponse,
  PaginatedResponseDto,
} from '../../common/dto/common.dto';
import { LeaveBalanceService } from '../leave-balance/leave-balance.service';
import { AuditService } from '../../common/services/audit.service';
import { AuditChangeType } from '../../entities/audit-log.entity';

@Injectable()
export class LeaveRequestService {
  constructor(
    @InjectRepository(LeaveRequest)
    private readonly leaveRequestRepository: Repository<LeaveRequest>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(ApprovalRecord)
    private readonly approvalRecordRepository: Repository<ApprovalRecord>,
    @InjectRepository(Calendar)
    private readonly calendarRepository: Repository<Calendar>,
    @InjectRepository(EmployeeSchedule)
    private readonly employeeScheduleRepository: Repository<EmployeeSchedule>,
    @InjectRepository(TodoReminder)
    private readonly todoReminderRepository: Repository<TodoReminder>,
    @Inject(forwardRef(() => LeaveBalanceService))
    private readonly leaveBalanceService: LeaveBalanceService,
    private readonly auditService: AuditService,
  ) {}

  generateRequestNo(): string {
    const now = new Date();
    const dateStr = now.getFullYear().toString() +
      (now.getMonth() + 1).toString().padStart(2, '0') +
      now.getDate().toString().padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `LV${dateStr}${random}`;
  }

  async createLeaveRequest(dto: CreateLeaveRequestDto): Promise<LeaveRequest> {
    const employee = await this.employeeRepository.findOne({ where: { id: dto.employeeId } });
    if (!employee) {
      throw new NotFoundException('员工不存在');
    }

    const approver = await this.employeeRepository.findOne({ where: { id: dto.approverId } });
    if (!approver) {
      throw new NotFoundException('审批人不存在');
    }

    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    if (startDate > endDate) {
      throw new BadRequestException('开始日期不能晚于结束日期');
    }

    if (dto.durationType !== LeaveDurationType.FULL_DAY && dto.totalDays > 1) {
      throw new BadRequestException('半天假只能申请单日');
    }

    const request = this.leaveRequestRepository.create({
      requestNo: this.generateRequestNo(),
      employeeId: dto.employeeId,
      leaveType: dto.leaveType,
      durationType: dto.durationType || LeaveDurationType.FULL_DAY,
      startDate: startDate,
      endDate: endDate,
      totalDays: dto.totalDays,
      reason: dto.reason,
      approverId: dto.approverId,
      attachmentUrl: dto.attachmentUrl,
      status: LeaveRequestStatus.DRAFT,
    });

    const saved = await this.leaveRequestRepository.save(request);

    await this.auditService.logChange({
      entityType: 'LeaveRequest',
      entityId: saved.id,
      changeType: AuditChangeType.CREATE,
      operatorId: dto.employeeId,
      operatorName: employee.name,
      newValue: saved,
      changeReason: '创建请假申请',
    });

    return saved;
  }

  async updateLeaveRequest(
    requestId: string,
    dto: UpdateLeaveRequestDto,
    operatorId?: string,
    operatorName?: string,
  ): Promise<LeaveRequest> {
    const request = await this.leaveRequestRepository.findOne({ where: { id: requestId } });
    if (!request) {
      throw new NotFoundException('请假申请不存在');
    }

    if (request.status !== LeaveRequestStatus.DRAFT && request.status !== LeaveRequestStatus.REJECTED) {
      throw new BadRequestException('当前状态不允许修改，只有草稿或已拒绝状态可修改');
    }

    const oldValue = { ...request };

    if (dto.leaveType) request.leaveType = dto.leaveType;
    if (dto.durationType) {
      if (dto.durationType !== LeaveDurationType.FULL_DAY && request.totalDays > 1) {
        throw new BadRequestException('半天假只能申请单日');
      }
      request.durationType = dto.durationType;
    }
    if (dto.startDate) request.startDate = new Date(dto.startDate);
    if (dto.endDate) {
      request.endDate = new Date(dto.endDate);
    }
    if (request.startDate > request.endDate) {
      throw new BadRequestException('开始日期不能晚于结束日期');
    }
    if (dto.totalDays) request.totalDays = dto.totalDays;
    if (dto.reason) request.reason = dto.reason;
    if (dto.attachmentUrl !== undefined) request.attachmentUrl = dto.attachmentUrl;
    if (dto.approverId) request.approverId = dto.approverId;

    const saved = await this.leaveRequestRepository.save(request);

    await this.auditService.logChange({
      entityType: 'LeaveRequest',
      entityId: saved.id,
      changeType: AuditChangeType.UPDATE,
      operatorId,
      operatorName,
      oldValue,
      newValue: saved,
      changeReason: dto.changeReason,
    });

    return saved;
  }

  async submitLeaveRequest(
    dto: SubmitLeaveRequestDto,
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

    if (request.status !== LeaveRequestStatus.DRAFT && request.status !== LeaveRequestStatus.REJECTED) {
      throw new BadRequestException('当前状态不允许提交');
    }

    const validateResult = await this.validateLeaveRequest({
      employeeId: request.employeeId,
      leaveType: request.leaveType,
      startDate: request.startDate.toISOString().split('T')[0],
      endDate: request.endDate.toISOString().split('T')[0],
      durationType: request.durationType,
      totalDays: request.totalDays,
    });

    if (!validateResult.valid) {
      throw new BadRequestException(validateResult.message || '假单校验失败');
    }

    // 使用校验后的实际扣假天数
    const actualDeductDays = validateResult.details?.expectedDays ?? request.totalDays;

    // 更新申请单的总天数为校验后的准确值
    const oldRequestDays = request.totalDays;
    request.totalDays = actualDeductDays;

    await this.leaveBalanceService.freezeBalance(
      request.employeeId,
      request.leaveType,
      actualDeductDays,
      request.id,
      request.startDate.getFullYear(),
    );

    const oldValue = { ...request, totalDays: oldRequestDays };
    request.status = LeaveRequestStatus.PENDING_APPROVAL;
    request.submittedAt = new Date();
    const saved = await this.leaveRequestRepository.save(request);

    await this.createApprovalRecord(
      request.id,
      request.approverId,
      request.approver?.name || '',
      ApprovalAction.SUBMIT,
      '提交申请',
      1,
    );

    await this.createTodoReminder({
      userId: request.approverId,
      type: TodoType.LEAVE_APPROVAL,
      priority: TodoPriority.HIGH,
      title: '新的请假审批待处理',
      content: `${request.employee?.name || '员工'}提交了${this.getLeaveTypeLabel(request.leaveType)}申请，时长${request.totalDays}天，请及时审批。`,
      leaveRequestId: request.id,
      relatedData: { requestNo: request.requestNo, employeeName: request.employee?.name },
    });

    await this.createTodoReminder({
      userId: request.employeeId,
      type: TodoType.LEAVE_SUBMITTED,
      priority: TodoPriority.MEDIUM,
      title: '请假申请已提交',
      content: `您的请假申请（单号：${request.requestNo}）已提交，等待${request.approver?.name || '主管'}审批。`,
      leaveRequestId: request.id,
      relatedData: { requestNo: request.requestNo },
    });

    await this.auditService.logStatusChange(
      'LeaveRequest',
      saved.id,
      oldValue.status,
      saved.status,
      '提交请假申请',
      operatorId,
      operatorName,
      clientIp,
    );

    return saved;
  }

  async withdrawLeaveRequest(
    dto: WithdrawLeaveRequestDto,
    operatorId?: string,
    operatorName?: string,
    clientIp?: string,
  ): Promise<LeaveRequest> {
    const request = await this.leaveRequestRepository.findOne({
      where: { id: dto.requestId },
      relations: ['employee'],
    });
    if (!request) {
      throw new NotFoundException('请假申请不存在');
    }

    if (request.status !== LeaveRequestStatus.PENDING_APPROVAL) {
      throw new BadRequestException('只有待审批状态的申请可以撤回');
    }

    if (operatorId && request.employeeId !== operatorId) {
      throw new ForbiddenException('只有申请人可以撤回申请');
    }

    await this.leaveBalanceService.unfreezeBalance(
      request.employeeId,
      request.leaveType,
      request.totalDays,
      request.startDate.getFullYear(),
    );

    const oldValue = { ...request };
    request.status = LeaveRequestStatus.WITHDRAWN;
    request.withdrawnAt = new Date();
    const saved = await this.leaveRequestRepository.save(request);

    if (request.approverId) {
      await this.markTodoAsProcessed(request.approverId, request.id, TodoType.LEAVE_APPROVAL);
    }

    await this.auditService.logStatusChange(
      'LeaveRequest',
      saved.id,
      oldValue.status,
      saved.status,
      dto.reason,
      operatorId,
      operatorName,
      clientIp,
    );

    return saved;
  }

  async cancelLeaveRequest(
    dto: CancelLeaveRequestDto,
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

    if (request.status !== LeaveRequestStatus.APPROVED) {
      throw new BadRequestException('只有已通过的假期可以取消');
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (request.endDate < today) {
      throw new BadRequestException('假期已结束，无法取消');
    }

    if (request.balanceDeducted) {
      await this.leaveBalanceService.refundBalance(
        request.employeeId,
        request.leaveType,
        request.totalDays,
        request.id,
        operatorId,
        operatorName,
        request.startDate.getFullYear(),
      );
    }

    const oldValue = { ...request };
    request.status = LeaveRequestStatus.CANCELLED;
    request.cancelledAt = new Date();
    request.cancelReason = dto.cancelReason;
    request.balanceDeducted = false;
    const saved = await this.leaveRequestRepository.save(request);

    await this.auditService.logStatusChange(
      'LeaveRequest',
      saved.id,
      oldValue.status,
      saved.status,
      dto.cancelReason,
      operatorId,
      operatorName,
      clientIp,
    );

    return saved;
  }

  async getLeaveRequests(
    query: QueryLeaveRequestDto,
  ): Promise<PaginatedResponseDto<LeaveRequest>> {
    const {
      page = 1,
      pageSize = 20,
      requestNo,
      employeeId,
      employeeName,
      departmentId,
      leaveType,
      status,
      approverId,
      dateFrom,
      dateTo,
      submittedFrom,
      submittedTo,
    } = query;

    const queryBuilder = this.leaveRequestRepository.createQueryBuilder('lr');
    queryBuilder.leftJoinAndSelect('lr.employee', 'employee');
    queryBuilder.leftJoinAndSelect('employee.department', 'department');
    queryBuilder.leftJoinAndSelect('lr.approver', 'approver');

    if (requestNo) {
      queryBuilder.andWhere('lr.requestNo LIKE :requestNo', { requestNo: `%${requestNo}%` });
    }
    if (employeeId) {
      queryBuilder.andWhere('lr.employeeId = :employeeId', { employeeId });
    }
    if (employeeName) {
      queryBuilder.andWhere('employee.name LIKE :employeeName', { employeeName: `%${employeeName}%` });
    }
    if (departmentId) {
      queryBuilder.andWhere('department.id = :departmentId', { departmentId });
    }
    if (leaveType) {
      queryBuilder.andWhere('lr.leaveType = :leaveType', { leaveType });
    }
    if (status) {
      queryBuilder.andWhere('lr.status = :status', { status });
    }
    if (approverId) {
      queryBuilder.andWhere('lr.approverId = :approverId', { approverId });
    }
    if (dateFrom) {
      queryBuilder.andWhere('lr.endDate >= :dateFrom', { dateFrom: new Date(dateFrom) });
    }
    if (dateTo) {
      queryBuilder.andWhere('lr.startDate <= :dateTo', { dateTo: new Date(dateTo) });
    }
    if (submittedFrom) {
      queryBuilder.andWhere('lr.submittedAt >= :submittedFrom', { submittedFrom: new Date(submittedFrom) });
    }
    if (submittedTo) {
      queryBuilder.andWhere('lr.submittedAt <= :submittedTo', { submittedTo: new Date(submittedTo + ' 23:59:59') });
    }

    queryBuilder.orderBy('lr.createdAt', 'DESC');
    queryBuilder.skip((page - 1) * pageSize).take(pageSize);

    const [list, total] = await queryBuilder.getManyAndCount();
    return createPaginatedResponse(list, total, page, pageSize);
  }

  async getLeaveRequestDetail(requestId: string): Promise<LeaveRequest> {
    const request = await this.leaveRequestRepository.findOne({
      where: { id: requestId },
      relations: ['employee', 'employee.department', 'approver'],
    });
    if (!request) {
      throw new NotFoundException('请假申请不存在');
    }
    return request;
  }

  async validateLeaveRequest(dto: ValidateLeaveRequestDto): Promise<{
    valid: boolean;
    message?: string;
    details?: {
      calendarWorkdays: number;
      actualWorkdays: number;
      holidays: string[];
      weekends: string[];
      scheduledOffDays: string[];
      actualLeaveDays: number;
      expectedDays: number;
      balanceAvailable: number;
      balanceSufficient: boolean;
      overlappingRequests: Array<{
        id: string;
        requestNo: string;
        leaveType: string;
        startDate: Date;
        endDate: Date;
        totalDays: number;
        status: string;
        overlapType: string;
      }>;
    };
  }> {
    const result: any = { valid: true };
    const details: any = {
      calendarWorkdays: 0,
      actualWorkdays: 0,
      holidays: [],
      weekends: [],
      scheduledOffDays: [],
      actualLeaveDays: 0,
      expectedDays: 0,
      balanceAvailable: 0,
      balanceSufficient: true,
      overlappingRequests: [],
    };

    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(0, 0, 0, 0);

    // ============================================
    // 需求1：半天假只能是同一天
    // ============================================
    const isHalfDay = dto.durationType !== undefined && dto.durationType !== LeaveDurationType.FULL_DAY;
    if (isHalfDay) {
      const startStr = startDate.toISOString().split('T')[0];
      const endStr = endDate.toISOString().split('T')[0];
      if (startStr !== endStr) {
        result.valid = false;
        result.message = '半天假只能申请同一天，开始日期和结束日期必须相同';
        result.details = details;
        return result;
      }
    }

    const dates: Date[] = [];
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      dates.push(new Date(d));
    }

    // ============================================
    // 日历信息
    // ============================================
    const calendarDates = await this.calendarRepository.find({
      where: {
        date: In(dates),
      },
    });

    const dateCalendarMap = new Map<string, Calendar>();
    for (const cal of calendarDates) {
      const dateStr = cal.date.toISOString().split('T')[0];
      dateCalendarMap.set(dateStr, cal);
    }

    // 统计日历层面的工作日
    let calendarWorkdays = 0;
    const nonWorkdaySet = new Set<string>();

    for (const date of dates) {
      const dateStr = date.toISOString().split('T')[0];
      const cal = dateCalendarMap.get(dateStr);

      let isWorkday = true;

      if (cal) {
        if (cal.isHoliday) {
          details.holidays.push(dateStr);
          isWorkday = false;
        } else if (cal.isWeekend && cal.type !== 'adjusted_workday') {
          details.weekends.push(dateStr);
          isWorkday = false;
        }
      } else {
        const weekday = date.getDay();
        if (weekday === 0 || weekday === 6) {
          details.weekends.push(dateStr);
          isWorkday = false;
        }
      }

      if (isWorkday) {
        calendarWorkdays++;
      } else {
        nonWorkdaySet.add(dateStr);
      }
    }
    details.calendarWorkdays = calendarWorkdays;

    // ============================================
    // 需求3：排班休息日处理
    // ============================================
    const schedules = await this.employeeScheduleRepository.find({
      where: {
        employeeId: dto.employeeId,
        date: In(dates),
        isWorkingDay: false,
      },
    });

    const scheduledOffSet = new Set<string>();
    for (const sched of schedules) {
      const dateStr = sched.date.toISOString().split('T')[0];
      details.scheduledOffDays.push(dateStr);
      scheduledOffSet.add(dateStr);
      nonWorkdaySet.add(dateStr);
    }

    // 计算实际应该扣假的天数（扣除节假日、周末、排班休息日）
    let actualWorkdays = 0;
    for (const date of dates) {
      const dateStr = date.toISOString().split('T')[0];
      if (!nonWorkdaySet.has(dateStr)) {
        actualWorkdays++;
      }
    }
    details.actualWorkdays = actualWorkdays;

    // 计算期望的申请天数
    let expectedDays: number;
    if (isHalfDay) {
      // 半天假检查
      const onlyDateStr = startDate.toISOString().split('T')[0];
      if (nonWorkdaySet.has(onlyDateStr)) {
        result.valid = false;
        result.message = '所选日期为节假日、周末或排班休息日，无需申请半天假';
        result.details = details;
        return result;
      }
      expectedDays = 0.5;
    } else {
      // 整天假检查：实际工作日为0时拒绝
      if (actualWorkdays === 0) {
        result.valid = false;
        result.message = '所选日期全部为节假日、周末或排班休息日，无需申请假期';
        result.details = details;
        return result;
      }
      expectedDays = actualWorkdays;
    }
    details.expectedDays = expectedDays;
    details.actualLeaveDays = expectedDays;

    // ============================================
    // 需求1：申请天数必须与期望天数完全一致
    // ============================================
    if (Math.abs(dto.totalDays - expectedDays) > 0.001) {
      result.valid = false;
      if (dto.totalDays < expectedDays) {
        result.message = `申请天数不足，该日期范围内实际应请假${expectedDays}天，请修改申请天数后重试`;
      } else {
        result.message = `申请天数过多，该日期范围内实际只需请假${expectedDays}天，请修改申请天数后重试`;
      }
      result.details = details;
      return result;
    }

    // ============================================
    // 余额校验
    // ============================================
    const balance = await this.leaveBalanceService.getAvailableBalance(
      dto.employeeId,
      dto.leaveType,
      startDate.getFullYear(),
    );
    details.balanceAvailable = balance;
    details.balanceSufficient = balance >= expectedDays;

    if (balance < expectedDays) {
      result.valid = false;
      result.message = `假额不足，当前可用${balance}天，申请${expectedDays}天`;
      result.details = details;
      return result;
    }

    // ============================================
    // 需求2：交叉假期检测（任何交叉都拦截，包括完全包含）
    // ============================================
    // 查询逻辑：(新.start <= 旧.end) AND (新.end >= 旧.start)
    // 这样可以检测到任何交叉：部分重叠、完全包含、完全被包含
    const existingRequests = await this.leaveRequestRepository
      .createQueryBuilder('lr')
      .where('lr.employeeId = :employeeId', { employeeId: dto.employeeId })
      .andWhere('lr.status IN (:...statuses)', {
        statuses: [LeaveRequestStatus.PENDING_APPROVAL, LeaveRequestStatus.APPROVED],
      })
      .andWhere('lr.startDate <= :endDate', { endDate })
      .andWhere('lr.endDate >= :startDate', { startDate })
      .getMany();

    const overlappingRequests: any[] = [];
    for (const req of existingRequests) {
      const reqStart = new Date(req.startDate);
      const reqEnd = new Date(req.endDate);
      reqStart.setHours(0, 0, 0, 0);
      reqEnd.setHours(0, 0, 0, 0);

      let overlapType = '部分重叠';
      if (startDate >= reqStart && endDate <= reqEnd) {
        overlapType = '新假期完全被旧假期包含';
      } else if (startDate <= reqStart && endDate >= reqEnd) {
        overlapType = '新假期完全包含旧假期';
      } else if (startDate < reqStart) {
        overlapType = '前半段重叠';
      } else {
        overlapType = '后半段重叠';
      }

      overlappingRequests.push({
        id: req.id,
        requestNo: req.requestNo,
        leaveType: req.leaveType,
        startDate: req.startDate,
        endDate: req.endDate,
        totalDays: req.totalDays,
        status: req.status,
        overlapType,
      });
    }
    details.overlappingRequests = overlappingRequests;

    if (overlappingRequests.length > 0) {
      result.valid = false;
      const conflictNos = overlappingRequests.map(r => r.requestNo).join('、');
      result.message = `该时间段与已有假期冲突，冲突单号：${conflictNos}`;
      result.details = details;
      return result;
    }

    result.details = details;
    return result;
  }

  async getApprovalRecords(requestId: string): Promise<ApprovalRecord[]> {
    return this.approvalRecordRepository.find({
      where: { leaveRequestId: requestId },
      relations: ['approver'],
      order: { approvalOrder: 'ASC', createdAt: 'ASC' },
    });
  }

  private async createApprovalRecord(
    leaveRequestId: string,
    approverId: string,
    approverName: string,
    action: ApprovalAction,
    comment: string,
    order: number = 1,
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
      { status: TodoStatus.DISMISSED, processedAt: new Date() },
    );
  }

  private getLeaveTypeLabel(type: LeaveType): string {
    const map: Record<LeaveType, string> = {
      [LeaveType.ANNUAL]: '年假',
      [LeaveType.COMPENSATORY]: '调休假',
      [LeaveType.SICK]: '病假',
      [LeaveType.PERSONAL]: '事假',
      [LeaveType.MATERNITY]: '产假',
      [LeaveType.PATERNITY]: '陪产假',
      [LeaveType.BEREAVEMENT]: '丧假',
      [LeaveType.MARRIAGE]: '婚假',
      [LeaveType.OTHER]: '其他假',
    };
    return map[type] || type;
  }
}
