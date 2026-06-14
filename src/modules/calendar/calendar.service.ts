import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, In, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { Calendar, CalendarType } from '../../entities/calendar.entity';
import { EmployeeSchedule } from '../../entities/employee-schedule.entity';
import { LeaveRequest, LeaveRequestStatus } from '../../entities/leave-request.entity';
import { Employee } from '../../entities/employee.entity';
import {
  QueryCalendarDto,
  SetHolidayDto,
  SetAdjustedWorkdayDto,
  BatchSetCalendarDto,
  QueryEmployeesOnLeaveDto,
} from './dto/calendar.dto';
import {
  createPaginatedResponse,
  PaginatedResponseDto,
} from '../../common/dto/common.dto';
import { AuditService } from '../../common/services/audit.service';
import { AuditChangeType } from '../../entities/audit-log.entity';

@Injectable()
export class CalendarService {
  constructor(
    @InjectRepository(Calendar)
    private readonly calendarRepository: Repository<Calendar>,
    @InjectRepository(EmployeeSchedule)
    private readonly employeeScheduleRepository: Repository<EmployeeSchedule>,
    @InjectRepository(LeaveRequest)
    private readonly leaveRequestRepository: Repository<LeaveRequest>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    private readonly auditService: AuditService,
  ) {}

  generateCalendarForYear(year: number): Calendar[] {
    const calendars: Calendar[] = [];
    const start = new Date(year, 0, 1);
    const end = new Date(year, 11, 31);

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const date = new Date(d);
      const weekday = date.getDay();
      const isWeekend = weekday === 0 || weekday === 6;

      const cal = new Calendar();
      cal.date = date;
      cal.year = year;
      cal.month = date.getMonth() + 1;
      cal.day = date.getDate();
      cal.weekday = weekday;
      cal.isWeekend = isWeekend;
      cal.isHoliday = false;
      cal.isWorkday = !isWeekend;
      cal.type = isWeekend ? CalendarType.WEEKEND : CalendarType.WORKDAY;

      calendars.push(cal);
    }

    return calendars;
  }

  async ensureCalendarForYear(year: number): Promise<void> {
    const existing = await this.calendarRepository.count({ where: { year } });
    if (existing === 0) {
      const calendars = this.generateCalendarForYear(year);
      await this.calendarRepository.save(calendars, { chunk: 100 });
    } else if (existing < 365) {
      const existingDates = await this.calendarRepository.find({
        select: ['date'],
        where: { year },
      });
      const existingDateSet = new Set(
        existingDates.map((d) => d.date.toISOString().split('T')[0]),
      );
      const allCalendars = this.generateCalendarForYear(year);
      const missing = allCalendars.filter(
        (c) => !existingDateSet.has(c.date.toISOString().split('T')[0]),
      );
      if (missing.length > 0) {
        await this.calendarRepository.save(missing, { chunk: 100 });
      }
    }
  }

  async getCalendar(query: QueryCalendarDto): Promise<PaginatedResponseDto<Calendar>> {
    const { page = 1, pageSize = 50, dateFrom, dateTo, year, month, type, isHoliday, isWorkday } = query;

    if (year) {
      await this.ensureCalendarForYear(year);
    }

    const queryBuilder = this.calendarRepository.createQueryBuilder('cal');

    if (dateFrom && dateTo) {
      const fromYear = new Date(dateFrom).getFullYear();
      await this.ensureCalendarForYear(fromYear);
      const toYear = new Date(dateTo).getFullYear();
      if (toYear !== fromYear) await this.ensureCalendarForYear(toYear);

      queryBuilder.andWhere('cal.date BETWEEN :dateFrom AND :dateTo', {
        dateFrom: new Date(dateFrom),
        dateTo: new Date(dateTo),
      });
    }
    if (year) {
      queryBuilder.andWhere('cal.year = :year', { year });
    }
    if (month) {
      queryBuilder.andWhere('cal.month = :month', { month });
    }
    if (type) {
      queryBuilder.andWhere('cal.type = :type', { type });
    }
    if (isHoliday !== undefined) {
      queryBuilder.andWhere('cal.isHoliday = :isHoliday', { isHoliday });
    }
    if (isWorkday !== undefined) {
      queryBuilder.andWhere('cal.isWorkday = :isWorkday', { isWorkday });
    }

    queryBuilder.orderBy('cal.date', 'ASC');
    queryBuilder.skip((page - 1) * pageSize).take(pageSize);

    const [list, total] = await queryBuilder.getManyAndCount();
    return createPaginatedResponse(list, total, page, pageSize);
  }

  async getCalendarByDate(dateStr: string): Promise<Calendar> {
    const date = new Date(dateStr);
    const year = date.getFullYear();
    await this.ensureCalendarForYear(year);

    const cal = await this.calendarRepository.findOne({ where: { date } });
    if (!cal) {
      throw new NotFoundException('日期不存在');
    }
    return cal;
  }

  async setHoliday(
    dto: SetHolidayDto,
    operatorId?: string,
    operatorName?: string,
  ): Promise<Calendar> {
    const date = new Date(dto.date);
    const year = date.getFullYear();
    await this.ensureCalendarForYear(year);

    let cal = await this.calendarRepository.findOne({ where: { date } });
    if (!cal) {
      throw new NotFoundException('日期不存在');
    }

    const oldValue = { ...cal };
    cal.type = CalendarType.HOLIDAY;
    cal.name = dto.name;
    cal.isHoliday = true;
    cal.isWorkday = false;
    cal.remark = dto.remark || cal.remark;

    const saved = await this.calendarRepository.save(cal);

    await this.auditService.logChange({
      entityType: 'Calendar',
      entityId: saved.id,
      changeType: AuditChangeType.UPDATE,
      operatorId,
      operatorName,
      oldValue,
      newValue: saved,
      changeReason: '设置节假日',
    });

    return saved;
  }

  async setAdjustedWorkday(
    dto: SetAdjustedWorkdayDto,
    operatorId?: string,
    operatorName?: string,
  ): Promise<Calendar> {
    const date = new Date(dto.date);
    const year = date.getFullYear();
    await this.ensureCalendarForYear(year);

    let cal = await this.calendarRepository.findOne({ where: { date } });
    if (!cal) {
      throw new NotFoundException('日期不存在');
    }

    const oldValue = { ...cal };
    cal.type = CalendarType.ADJUSTED_WORKDAY;
    cal.name = dto.name;
    cal.isWeekend = false;
    cal.isWorkday = true;
    cal.isHoliday = false;
    cal.remark = dto.remark || cal.remark;

    const saved = await this.calendarRepository.save(cal);

    await this.auditService.logChange({
      entityType: 'Calendar',
      entityId: saved.id,
      changeType: AuditChangeType.UPDATE,
      operatorId,
      operatorName,
      oldValue,
      newValue: saved,
      changeReason: '设置调休工作日',
    });

    return saved;
  }

  async resetDateToDefault(
    dateStr: string,
    operatorId?: string,
    operatorName?: string,
  ): Promise<Calendar> {
    const date = new Date(dateStr);
    const cal = await this.calendarRepository.findOne({ where: { date } });
    if (!cal) {
      throw new NotFoundException('日期不存在');
    }

    const oldValue = { ...cal };
    const weekday = date.getDay();
    const isWeekend = weekday === 0 || weekday === 6;

    cal.type = isWeekend ? CalendarType.WEEKEND : CalendarType.WORKDAY;
    cal.name = null;
    cal.isWeekend = isWeekend;
    cal.isHoliday = false;
    cal.isWorkday = !isWeekend;

    const saved = await this.calendarRepository.save(cal);

    await this.auditService.logChange({
      entityType: 'Calendar',
      entityId: saved.id,
      changeType: AuditChangeType.UPDATE,
      operatorId,
      operatorName,
      oldValue,
      newValue: saved,
      changeReason: '重置为默认',
    });

    return saved;
  }

  async batchSetCalendar(
    dto: BatchSetCalendarDto,
    operatorId?: string,
    operatorName?: string,
  ): Promise<{ successCount: number; failedCount: number }> {
    let successCount = 0;
    let failedCount = 0;

    for (const item of dto.items) {
      try {
        const date = new Date(item.date);
        const year = date.getFullYear();
        await this.ensureCalendarForYear(year);

        let cal = await this.calendarRepository.findOne({ where: { date } });
        if (!cal) continue;

        cal.type = item.type;
        cal.name = item.name || cal.name;
        cal.remark = item.remark || cal.remark;

        switch (item.type) {
          case CalendarType.HOLIDAY:
            cal.isHoliday = true;
            cal.isWorkday = false;
            break;
          case CalendarType.ADJUSTED_WORKDAY:
            cal.isWeekend = false;
            cal.isWorkday = true;
            cal.isHoliday = false;
            break;
          case CalendarType.WEEKEND:
            cal.isWeekend = true;
            cal.isWorkday = false;
            cal.isHoliday = false;
            break;
          default:
            cal.isHoliday = false;
            cal.isWorkday = true;
        }

        await this.calendarRepository.save(cal);
        successCount++;
      } catch (e) {
        failedCount++;
      }
    }

    return { successCount, failedCount };
  }

  async getEmployeesOnLeave(
    query: QueryEmployeesOnLeaveDto,
  ): Promise<{
    date: string;
    employees: Array<{
      employeeId: string;
      employeeName: string;
      employeeNo: string;
      departmentId: string;
      departmentName: string;
      leaveType: string;
      leaveRequestId: string;
      requestNo: string;
      durationType: string;
      totalDays: number;
      startDate: Date;
      endDate: Date;
    }>;
  }> {
    const { date, dateFrom, dateTo, departmentId, employeeId } = query;

    let queryFrom: Date;
    let queryTo: Date;

    if (date) {
      queryFrom = new Date(date);
      queryTo = new Date(date);
    } else if (dateFrom && dateTo) {
      queryFrom = new Date(dateFrom);
      queryTo = new Date(dateTo);
    } else {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      queryFrom = today;
      queryTo = today;
    }

    const leaveQueryBuilder = this.leaveRequestRepository.createQueryBuilder('lr');
    leaveQueryBuilder.leftJoinAndSelect('lr.employee', 'employee');
    leaveQueryBuilder.leftJoinAndSelect('employee.department', 'department');

    leaveQueryBuilder.where(
      '(lr.startDate <= :queryTo AND lr.endDate >= :queryFrom)',
      { queryTo, queryFrom },
    );
    leaveQueryBuilder.andWhere('lr.status IN (:...statuses)', {
      statuses: [LeaveRequestStatus.APPROVED],
    });

    if (departmentId) {
      leaveQueryBuilder.andWhere('department.id = :departmentId', { departmentId });
    }
    if (employeeId) {
      leaveQueryBuilder.andWhere('lr.employeeId = :employeeId', { employeeId });
    }

    leaveQueryBuilder.orderBy('lr.startDate', 'ASC');

    const leaveRequests = await leaveQueryBuilder.getMany();

    const result: any[] = [];

    for (let d = new Date(queryFrom); d <= queryTo; d.setDate(d.getDate() + 1)) {
      const currentDate = new Date(d);
      const dateStr = currentDate.toISOString().split('T')[0];

      const employeesOnLeave = leaveRequests
        .filter((req) => req.startDate <= currentDate && req.endDate >= currentDate)
        .map((req) => ({
          employeeId: req.employeeId,
          employeeName: req.employee?.name || '',
          employeeNo: req.employee?.employeeNo || '',
          departmentId: req.employee?.departmentId || '',
          departmentName: req.employee?.department?.name || '',
          leaveType: req.leaveType,
          leaveRequestId: req.id,
          requestNo: req.requestNo,
          durationType: req.durationType,
          totalDays: req.totalDays,
          startDate: req.startDate,
          endDate: req.endDate,
        }));

      result.push({
        date: dateStr,
        employees: employeesOnLeave,
      });
    }

    if (date || (!dateFrom && !dateTo)) {
      return result[0] || { date: queryFrom.toISOString().split('T')[0], employees: [] };
    }

    return result as any;
  }

  async getDepartmentOnLeaveSummary(
    departmentId: string,
    dateStr?: string,
  ): Promise<{
    departmentId: string;
    departmentName: string;
    date: string;
    totalEmployees: number;
    onLeaveCount: number;
    onLeaveEmployees: any[];
    attendanceRate: number;
  }> {
    const targetDate = dateStr ? new Date(dateStr) : new Date();
    targetDate.setHours(0, 0, 0, 0);
    const dateStrFormatted = targetDate.toISOString().split('T')[0];

    const departmentQuery = this.employeeRepository.createQueryBuilder('e');
    departmentQuery.leftJoinAndSelect('e.department', 'department');
    departmentQuery.where('department.id = :departmentId', { departmentId });
    const employeesInDept = await departmentQuery.getMany();
    const totalEmployees = employeesInDept.length;
    const departmentName = employeesInDept[0]?.department?.name || '';

    const onLeaveQuery = this.leaveRequestRepository.createQueryBuilder('lr');
    onLeaveQuery.leftJoinAndSelect('lr.employee', 'employee');
    onLeaveQuery.leftJoinAndSelect('employee.department', 'department');
    onLeaveQuery.where('department.id = :departmentId', { departmentId });
    onLeaveQuery.andWhere(
      'lr.startDate <= :targetDate AND lr.endDate >= :targetDate',
      { targetDate },
    );
    onLeaveQuery.andWhere('lr.status = :status', {
      status: LeaveRequestStatus.APPROVED,
    });

    const onLeaveRequests = await onLeaveQuery.getMany();

    const onLeaveEmployees = onLeaveRequests.map((req) => ({
      employeeId: req.employeeId,
      employeeName: req.employee?.name,
      employeeNo: req.employee?.employeeNo,
      leaveType: req.leaveType,
      requestNo: req.requestNo,
      durationType: req.durationType,
      reason: req.reason,
    }));

    return {
      departmentId,
      departmentName,
      date: dateStrFormatted,
      totalEmployees,
      onLeaveCount: onLeaveEmployees.length,
      onLeaveEmployees,
      attendanceRate: totalEmployees > 0
        ? Number(((totalEmployees - onLeaveEmployees.length) / totalEmployees * 100).toFixed(2))
        : 100,
    };
  }

  async getWorkdaysBetween(
    dateFrom: string,
    dateTo: string,
  ): Promise<{ workdays: number; holidays: number; weekends: number; total: number }> {
    const from = new Date(dateFrom);
    const to = new Date(dateTo);

    const fromYear = from.getFullYear();
    const toYear = to.getFullYear();
    await this.ensureCalendarForYear(fromYear);
    if (toYear !== fromYear) await this.ensureCalendarForYear(toYear);

    const calendars = await this.calendarRepository.find({
      where: {
        date: Between(from, to),
      },
    });

    let workdays = 0;
    let holidays = 0;
    let weekends = 0;

    for (const cal of calendars) {
      if (cal.isWorkday) workdays++;
      if (cal.isHoliday) holidays++;
      if (cal.isWeekend && cal.type !== 'adjusted_workday') weekends++;
    }

    return {
      workdays,
      holidays,
      weekends,
      total: calendars.length,
    };
  }
}
