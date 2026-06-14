import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, In } from 'typeorm';
import {
  LeaveRequest,
  LeaveRequestStatus,
} from '../../entities/leave-request.entity';
import { LeaveType, LeaveBalance } from '../../entities/leave-balance.entity';
import { Employee } from '../../entities/employee.entity';
import { Department } from '../../entities/department.entity';
import { Calendar } from '../../entities/calendar.entity';
import {
  TodoReminder,
  TodoStatus,
} from '../../entities/todo-reminder.entity';
import { AuditLog } from '../../entities/audit-log.entity';
import {
  QueryLeaveDetailDto,
  MonthlyAbsenceSummaryDto,
  QueryTodoReminderDto,
  UpdateTodoStatusDto,
} from './dto/report.dto';
import {
  createPaginatedResponse,
  PaginatedResponseDto,
} from '../../common/dto/common.dto';

@Injectable()
export class ReportService {
  constructor(
    @InjectRepository(LeaveRequest)
    private readonly leaveRequestRepository: Repository<LeaveRequest>,
    @InjectRepository(LeaveBalance)
    private readonly leaveBalanceRepository: Repository<LeaveBalance>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(Department)
    private readonly departmentRepository: Repository<Department>,
    @InjectRepository(Calendar)
    private readonly calendarRepository: Repository<Calendar>,
    @InjectRepository(TodoReminder)
    private readonly todoReminderRepository: Repository<TodoReminder>,
    @InjectRepository(AuditLog)
    private readonly auditLogRepository: Repository<AuditLog>,
  ) {}

  async getPersonalLeaveDetail(
    query: QueryLeaveDetailDto,
  ): Promise<{
    summary: {
      employeeId: string;
      employeeName: string;
      employeeNo: string;
      departmentName: string;
      year: number;
      leaveSummary: Array<{
        leaveType: LeaveType;
        leaveTypeName: string;
        totalDays: number;
        usedDays: number;
        remainingDays: number;
        requestCount: number;
      }>;
    };
    list: PaginatedResponseDto<any>;
  }> {
    const {
      page = 1,
      pageSize = 20,
      employeeId,
      employeeNo,
      departmentId,
      leaveTypes,
      dateFrom,
      dateTo,
      year,
      month,
    } = query;

    if (!employeeId && !employeeNo) {
      throw new BadRequestException('必须指定员工ID或工号');
    }

    let employee: Employee | undefined;
    if (employeeId) {
      employee = await this.employeeRepository.findOne({
        where: { id: employeeId },
        relations: ['department'],
      });
    } else if (employeeNo) {
      employee = await this.employeeRepository.findOne({
        where: { employeeNo },
        relations: ['department'],
      });
    }

    if (!employee) {
      throw new NotFoundException('员工不存在');
    }

    const targetYear = year || new Date().getFullYear();
    const queryBuilder = this.leaveRequestRepository.createQueryBuilder('lr');
    queryBuilder.where('lr.employeeId = :employeeId', { employeeId: employee.id });

    if (leaveTypes && leaveTypes.length > 0) {
      queryBuilder.andWhere('lr.leaveType IN (:...leaveTypes)', { leaveTypes });
    }

    let rangeFrom: Date | undefined;
    let rangeTo: Date | undefined;

    if (dateFrom && dateTo) {
      rangeFrom = new Date(dateFrom);
      rangeTo = new Date(dateTo);
      queryBuilder.andWhere('(lr.startDate <= :rangeTo AND lr.endDate >= :rangeFrom)', {
        rangeTo,
        rangeFrom,
      });
    } else if (year) {
      const monthFilter = month;
      if (monthFilter) {
        rangeFrom = new Date(year, monthFilter - 1, 1);
        rangeTo = new Date(year, monthFilter, 0);
        queryBuilder.andWhere('(lr.startDate <= :rangeTo AND lr.endDate >= :rangeFrom)', {
          rangeTo,
          rangeFrom,
        });
      } else {
        rangeFrom = new Date(year, 0, 1);
        rangeTo = new Date(year, 11, 31);
        queryBuilder.andWhere('(lr.startDate <= :rangeTo AND lr.endDate >= :rangeFrom)', {
          rangeTo,
          rangeFrom,
        });
      }
    }

    queryBuilder.orderBy('lr.startDate', 'DESC');
    queryBuilder.skip((page - 1) * pageSize).take(pageSize);

    const [rawList, total] = await queryBuilder.getManyAndCount();

    const list = rawList.map((req) => {
      const durationDays = req.totalDays;
      return {
        id: req.id,
        requestNo: req.requestNo,
        leaveType: req.leaveType,
        leaveTypeName: this.getLeaveTypeLabel(req.leaveType),
        durationType: req.durationType,
        startDate: req.startDate,
        endDate: req.endDate,
        totalDays: durationDays,
        status: req.status,
        reason: req.reason,
        submittedAt: req.submittedAt,
        approvedAt: req.approvedAt,
      };
    });

    const balances = await this.leaveBalanceRepository.find({
      where: { employeeId: employee.id, year: targetYear },
    });

    const leaveTypeStats: Record<string, any> = {};
    for (const lt of Object.values(LeaveType)) {
      const bal = balances.find((b) => b.leaveType === lt);
      leaveTypeStats[lt] = {
        leaveType: lt,
        leaveTypeName: this.getLeaveTypeLabel(lt),
        totalDays: bal?.totalDays || 0,
        usedDays: 0,
        remainingDays: bal?.remainingDays || 0,
        requestCount: 0,
      };
    }

    const allLeaveRequestsForYear = await this.leaveRequestRepository.find({
      where: {
        employeeId: employee.id,
        status: In([
          LeaveRequestStatus.APPROVED,
          LeaveRequestStatus.PENDING_APPROVAL,
        ]),
      },
    });

    const yearStart = new Date(targetYear, 0, 1);
    const yearEnd = new Date(targetYear, 11, 31);

    for (const req of allLeaveRequestsForYear) {
      if (req.endDate < yearStart || req.startDate > yearEnd) continue;
      const stats = leaveTypeStats[req.leaveType];
      if (stats) {
        stats.usedDays += req.totalDays;
        stats.requestCount += 1;
      }
    }

    const leaveSummary = Object.values(leaveTypeStats);

    return {
      summary: {
        employeeId: employee.id,
        employeeName: employee.name,
        employeeNo: employee.employeeNo,
        departmentName: employee.department?.name || '',
        year: targetYear,
        leaveSummary,
      },
      list: createPaginatedResponse(list, total, page, pageSize),
    };
  }

  async getMonthlyAbsenceSummary(
    query: MonthlyAbsenceSummaryDto,
  ): Promise<{
    year: number;
    month: number;
    totalWorkdays: number;
    departmentSummary?: {
      departmentId: string;
      departmentName: string;
      totalEmployees: number;
      totalAbsenceDays: number;
      totalSickDays: number;
      totalPersonalDays: number;
      totalAnnualDays: number;
      totalOtherDays: number;
      absenceRate: number;
    };
    employeeSummaries: Array<{
      employeeId: string;
      employeeName: string;
      employeeNo: string;
      departmentId: string;
      departmentName: string;
      totalAbsenceDays: number;
      sickDays: number;
      personalDays: number;
      annualDays: number;
      compensatoryDays: number;
      otherDays: number;
      absenceRequests: any[];
    }>;
  }> {
    const { year, month, departmentId } = query;
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0);

    const calendars = await this.calendarRepository.find({
      where: {
        date: Between(monthStart, monthEnd),
        isWorkday: true,
      },
    });
    const totalWorkdays = calendars.length;

    const employeeQueryBuilder = this.employeeRepository.createQueryBuilder('e');
    employeeQueryBuilder.leftJoinAndSelect('e.department', 'department');
    if (departmentId) {
      employeeQueryBuilder.where('department.id = :departmentId', { departmentId });
    }
    const employees = await employeeQueryBuilder.getMany();

    const leaveQueryBuilder = this.leaveRequestRepository.createQueryBuilder('lr');
    leaveQueryBuilder.leftJoinAndSelect('lr.employee', 'employee');
    leaveQueryBuilder.leftJoinAndSelect('employee.department', 'department');
    leaveQueryBuilder.where('lr.status = :status', { status: LeaveRequestStatus.APPROVED });
    leaveQueryBuilder.andWhere('(lr.startDate <= :monthEnd AND lr.endDate >= :monthStart)', {
      monthEnd,
      monthStart,
    });
    if (departmentId) {
      leaveQueryBuilder.andWhere('department.id = :departmentId', { departmentId });
    }

    const leaveRequests = await leaveQueryBuilder.getMany();

    const employeeMap = new Map<string, any>();
    for (const emp of employees) {
      employeeMap.set(emp.id, {
        employeeId: emp.id,
        employeeName: emp.name,
        employeeNo: emp.employeeNo,
        departmentId: emp.departmentId,
        departmentName: emp.department?.name || '',
        totalAbsenceDays: 0,
        sickDays: 0,
        personalDays: 0,
        annualDays: 0,
        compensatoryDays: 0,
        otherDays: 0,
        absenceRequests: [],
      });
    }

    for (const req of leaveRequests) {
      const overlapDays = this.calculateOverlapDays(req.startDate, req.endDate, monthStart, monthEnd);
      const empStat = employeeMap.get(req.employeeId);
      if (!empStat) continue;

      empStat.totalAbsenceDays += overlapDays;
      switch (req.leaveType) {
        case LeaveType.SICK:
          empStat.sickDays += overlapDays;
          break;
        case LeaveType.PERSONAL:
          empStat.personalDays += overlapDays;
          break;
        case LeaveType.ANNUAL:
          empStat.annualDays += overlapDays;
          break;
        case LeaveType.COMPENSATORY:
          empStat.compensatoryDays += overlapDays;
          break;
        default:
          empStat.otherDays += overlapDays;
      }

      empStat.absenceRequests.push({
        id: req.id,
        requestNo: req.requestNo,
        leaveType: req.leaveType,
        leaveTypeName: this.getLeaveTypeLabel(req.leaveType),
        startDate: req.startDate,
        endDate: req.endDate,
        totalDays: req.totalDays,
        overlapDays,
      });
    }

    const employeeSummaries = Array.from(employeeMap.values()).sort(
      (a, b) => b.totalAbsenceDays - a.totalAbsenceDays,
    );

    let departmentSummary: any;
    if (departmentId) {
      const dept = await this.departmentRepository.findOne({ where: { id: departmentId } });
      const totalEmployees = employees.length;
      let totalAbsenceDays = 0;
      let totalSickDays = 0;
      let totalPersonalDays = 0;
      let totalAnnualDays = 0;
      let totalOtherDays = 0;

      for (const emp of employeeSummaries) {
        totalAbsenceDays += emp.totalAbsenceDays;
        totalSickDays += emp.sickDays;
        totalPersonalDays += emp.personalDays;
        totalAnnualDays += emp.annualDays;
        totalOtherDays += emp.otherDays;
      }

      const totalPersonDays = totalEmployees * totalWorkdays;
      const absenceRate = totalPersonDays > 0
        ? Number((totalAbsenceDays / totalPersonDays * 100).toFixed(2))
        : 0;

      departmentSummary = {
        departmentId,
        departmentName: dept?.name || '',
        totalEmployees,
        totalAbsenceDays: Number(totalAbsenceDays.toFixed(1)),
        totalSickDays: Number(totalSickDays.toFixed(1)),
        totalPersonalDays: Number(totalPersonalDays.toFixed(1)),
        totalAnnualDays: Number(totalAnnualDays.toFixed(1)),
        totalOtherDays: Number(totalOtherDays.toFixed(1)),
        absenceRate,
      };
    }

    return {
      year,
      month,
      totalWorkdays,
      departmentSummary,
      employeeSummaries,
    };
  }

  async getTodoReminders(
    query: QueryTodoReminderDto,
  ): Promise<PaginatedResponseDto<TodoReminder>> {
    const {
      page = 1,
      pageSize = 20,
      userId,
      type,
      priority,
      status,
      leaveRequestId,
    } = query;

    const queryBuilder = this.todoReminderRepository.createQueryBuilder('tr');

    if (userId) {
      queryBuilder.where('tr.userId = :userId', { userId });
    }
    if (type) {
      queryBuilder.andWhere('tr.type = :type', { type });
    }
    if (priority) {
      queryBuilder.andWhere('tr.priority = :priority', { priority });
    }
    if (status) {
      queryBuilder.andWhere('tr.status = :status', { status });
    }
    if (leaveRequestId) {
      queryBuilder.andWhere('tr.leaveRequestId = :leaveRequestId', { leaveRequestId });
    }

    queryBuilder.orderBy('CASE tr.priority WHEN "urgent" THEN 1 WHEN "high" THEN 2 WHEN "medium" THEN 3 ELSE 4 END', 'ASC');
    queryBuilder.addOrderBy('tr.createdAt', 'DESC');
    queryBuilder.skip((page - 1) * pageSize).take(pageSize);

    const [list, total] = await queryBuilder.getManyAndCount();
    return createPaginatedResponse(list, total, page, pageSize);
  }

  async getTodoSummary(userId: string): Promise<{
    unreadCount: number;
    totalCount: number;
    byType: Record<string, number>;
    byPriority: Record<string, number>;
  }> {
    const todos = await this.todoReminderRepository.find({
      where: { userId },
    });

    const totalCount = todos.length;
    const unreadCount = todos.filter((t) => t.status === TodoStatus.UNREAD).length;

    const byType: Record<string, number> = {};
    const byPriority: Record<string, number> = {};

    for (const todo of todos) {
      byType[todo.type] = (byType[todo.type] || 0) + 1;
      byPriority[todo.priority] = (byPriority[todo.priority] || 0) + 1;
    }

    return {
      unreadCount,
      totalCount,
      byType,
      byPriority,
    };
  }

  async updateTodoStatus(
    todoId: string,
    dto: UpdateTodoStatusDto,
  ): Promise<TodoReminder> {
    const todo = await this.todoReminderRepository.findOne({ where: { id: todoId } });
    if (!todo) {
      throw new NotFoundException('待办提醒不存在');
    }

    todo.status = dto.status;
    const now = new Date();
    if (dto.status === TodoStatus.READ) {
      todo.readAt = now;
    } else if (dto.status === TodoStatus.PROCESSED || dto.status === TodoStatus.DISMISSED) {
      todo.processedAt = now;
    }

    return this.todoReminderRepository.save(todo);
  }

  async batchMarkTodosAsRead(userId: string): Promise<{ updatedCount: number }> {
    const result = await this.todoReminderRepository
      .createQueryBuilder()
      .update(TodoReminder)
      .set({
        status: TodoStatus.READ,
        readAt: new Date(),
      })
      .where('userId = :userId AND status = :status', {
        userId,
        status: TodoStatus.UNREAD,
      })
      .execute();

    return { updatedCount: result.affected || 0 };
  }

  async getAuditLogs(
    entityType?: string,
    entityId?: string,
    page: number = 1,
    pageSize: number = 20,
  ): Promise<PaginatedResponseDto<AuditLog>> {
    const queryBuilder = this.auditLogRepository.createQueryBuilder('al');

    if (entityType) {
      queryBuilder.where('al.entityType = :entityType', { entityType });
    }
    if (entityId) {
      queryBuilder.andWhere('al.entityId = :entityId', { entityId });
    }

    queryBuilder.orderBy('al.createdAt', 'DESC');
    queryBuilder.skip((page - 1) * pageSize).take(pageSize);

    const [list, total] = await queryBuilder.getManyAndCount();
    return createPaginatedResponse(list, total, page, pageSize);
  }

  private calculateOverlapDays(
    start1: Date,
    end1: Date,
    start2: Date,
    end2: Date,
  ): number {
    const overlapStart = start1 > start2 ? start1 : start2;
    const overlapEnd = end1 < end2 ? end1 : end2;

    if (overlapStart > overlapEnd) return 0;

    const msPerDay = 1000 * 60 * 60 * 24;
    const days = Math.ceil((overlapEnd.getTime() - overlapStart.getTime() + msPerDay) / msPerDay);

    return Number(days.toFixed(1));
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
