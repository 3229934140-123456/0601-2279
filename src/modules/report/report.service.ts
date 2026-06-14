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
import { CalendarType } from '../../entities/calendar.entity';
import {
  TodoReminder,
  TodoStatus,
} from '../../entities/todo-reminder.entity';
import { AuditLog } from '../../entities/audit-log.entity';
import { EmployeeSchedule } from '../../entities/employee-schedule.entity';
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
    @InjectRepository(EmployeeSchedule)
    private readonly scheduleRepository: Repository<EmployeeSchedule>,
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
    monthStart.setHours(0, 0, 0, 0);
    monthEnd.setHours(23, 59, 59, 999);

    // 获取当月所有日期
    const monthDates: Date[] = [];
    for (let d = new Date(monthStart); d <= monthEnd; d.setDate(d.getDate() + 1)) {
      monthDates.push(new Date(d));
    }

    // 获取当月日历信息（工作日/节假日/周末）
    const calendars = await this.calendarRepository.find({
      where: {
        date: Between(monthStart, monthEnd),
      },
    });
    const calendarMap = new Map<string, Calendar>();
    for (const cal of calendars) {
      const dateStr = cal.date.toISOString().split('T')[0];
      calendarMap.set(dateStr, cal);
    }

    // 计算当月真正的工作日数（排除节假日、周末，包含调休上班）
    let totalWorkdays = 0;
    const workdaySet = new Set<string>();
    for (const date of monthDates) {
      const dateStr = date.toISOString().split('T')[0];
      const cal = calendarMap.get(dateStr);
      let isWorkday = true;
      if (cal) {
        if (cal.isHoliday) isWorkday = false;
        else if (cal.isWeekend && cal.type !== CalendarType.ADJUSTED_WORKDAY) isWorkday = false;
      } else {
        const weekday = date.getDay();
        if (weekday === 0 || weekday === 6) isWorkday = false;
      }
      if (isWorkday) {
        totalWorkdays++;
        workdaySet.add(dateStr);
      }
    }

    // 获取员工列表
    const employeeQueryBuilder = this.employeeRepository.createQueryBuilder('e');
    employeeQueryBuilder.leftJoinAndSelect('e.department', 'department');
    if (departmentId) {
      employeeQueryBuilder.where('department.id = :departmentId', { departmentId });
    }
    const employees = await employeeQueryBuilder.getMany();

    // 获取所有当月有交叉的已通过请假申请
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

    // 预获取所有相关员工在该月的排班休息日
    const employeeIds = employees.map(e => e.id);
    let allSchedules: EmployeeSchedule[] = [];
    if (employeeIds.length > 0) {
      allSchedules = await this.scheduleRepository
        .createQueryBuilder('es')
        .where('es.employeeId IN (:...employeeIds)', { employeeIds })
        .andWhere('es.date BETWEEN :monthStart AND :monthEnd', { monthStart, monthEnd })
        .andWhere('es.isWorkingDay = :isWorkingDay', { isWorkingDay: false })
        .getMany();
    }

    // 构建排班休息日Map: employeeId -> Set<dateStr>
    const scheduleOffMap = new Map<string, Set<string>>();
    for (const sched of allSchedules) {
      const dateStr = sched.date.toISOString().split('T')[0];
      if (!scheduleOffMap.has(sched.employeeId)) {
        scheduleOffMap.set(sched.employeeId, new Set());
      }
      scheduleOffMap.get(sched.employeeId)!.add(dateStr);
    }

    // 初始化员工统计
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

    // 处理每个请假申请，计算真实缺勤天数
    for (const req of leaveRequests) {
      const empStat = employeeMap.get(req.employeeId);
      if (!empStat) continue;

      // 计算该申请在当月的真实缺勤天数
      const actualDays = this.calculateActualAbsenceDaysInMonth(
        req,
        year,
        month,
        workdaySet,
        scheduleOffMap.get(req.employeeId),
      );

      if (actualDays <= 0) continue;

      // 按假类型累加
      empStat.totalAbsenceDays = Number((empStat.totalAbsenceDays + actualDays).toFixed(1));
      switch (req.leaveType) {
        case LeaveType.SICK:
          empStat.sickDays = Number((empStat.sickDays + actualDays).toFixed(1));
          break;
        case LeaveType.PERSONAL:
          empStat.personalDays = Number((empStat.personalDays + actualDays).toFixed(1));
          break;
        case LeaveType.ANNUAL:
          empStat.annualDays = Number((empStat.annualDays + actualDays).toFixed(1));
          break;
        case LeaveType.COMPENSATORY:
          empStat.compensatoryDays = Number((empStat.compensatoryDays + actualDays).toFixed(1));
          break;
        default:
          empStat.otherDays = Number((empStat.otherDays + actualDays).toFixed(1));
      }

      empStat.absenceRequests.push({
        id: req.id,
        requestNo: req.requestNo,
        leaveType: req.leaveType,
        leaveTypeName: this.getLeaveTypeLabel(req.leaveType),
        durationType: req.durationType,
        startDate: req.startDate,
        endDate: req.endDate,
        totalDays: req.totalDays,
        actualDaysInMonth: actualDays,
      });
    }

    // 排序：按缺勤天数降序
    const employeeSummaries = Array.from(employeeMap.values()).sort(
      (a, b) => b.totalAbsenceDays - a.totalAbsenceDays,
    );

    // 部门汇总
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

  /**
   * 计算某个请假申请在指定月份的真实缺勤天数
   * 规则：
   * 1. 只计算落在当月的日期
   * 2. 只计算是工作日（非节假日、非周末）的日期
   * 3. 排除员工的排班休息日
   * 4. 半天假算0.5天
   */
  private calculateActualAbsenceDaysInMonth(
    request: LeaveRequest,
    year: number,
    month: number,
    workdaySet: Set<string>,
    scheduleOffSet?: Set<string>,
  ): number {
    const reqStart = new Date(request.startDate);
    const reqEnd = new Date(request.endDate);
    reqStart.setHours(0, 0, 0, 0);
    reqEnd.setHours(23, 59, 59, 999);

    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0);
    monthStart.setHours(0, 0, 0, 0);
    monthEnd.setHours(23, 59, 59, 999);

    // 计算实际重叠的日期范围
    const overlapStart = reqStart > monthStart ? reqStart : monthStart;
    const overlapEnd = reqEnd < monthEnd ? reqEnd : monthEnd;

    if (overlapStart > overlapEnd) return 0;

    const isHalfDay = request.durationType && request.durationType !== 'full_day';
    let totalDays = 0;

    // 遍历重叠范围内的每一天
    for (let d = new Date(overlapStart); d <= overlapEnd; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];

      // 必须是工作日（已排除节假日、周末）
      if (!workdaySet.has(dateStr)) continue;

      // 排除排班休息日
      if (scheduleOffSet && scheduleOffSet.has(dateStr)) continue;

      // 如果是半天假，只算0.5天（且必须是请假的开始或结束日）
      if (isHalfDay) {
        const reqDateStr = reqStart.toISOString().split('T')[0];
        if (dateStr === reqDateStr) {
          totalDays += 0.5;
        }
      } else {
        totalDays += 1;
      }
    }

    return Number(totalDays.toFixed(1));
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
