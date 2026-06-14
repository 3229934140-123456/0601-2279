import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { LeaveBalance, LeaveType } from '../../entities/leave-balance.entity';
import { Employee } from '../../entities/employee.entity';
import { BalanceChangeRecord, BalanceChangeReason } from '../../entities/balance-change-record.entity';
import {
  QueryLeaveBalanceDto,
  GrantLeaveBalanceDto,
  AdjustLeaveBalanceDto,
  BatchGrantLeaveBalanceDto,
} from './dto/leave-balance.dto';
import { createPaginatedResponse, PaginatedResponseDto } from '../../common/dto/common.dto';
import { AuditService } from '../../common/services/audit.service';
import { AuditChangeType } from '../../entities/audit-log.entity';

@Injectable()
export class LeaveBalanceService {
  constructor(
    @InjectRepository(LeaveBalance)
    private readonly leaveBalanceRepository: Repository<LeaveBalance>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(BalanceChangeRecord)
    private readonly balanceChangeRecordRepository: Repository<BalanceChangeRecord>,
    private readonly auditService: AuditService,
  ) {}

  async getLeaveBalances(
    query: QueryLeaveBalanceDto,
  ): Promise<PaginatedResponseDto<LeaveBalance>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const { employeeId, employeeNo, departmentId, leaveType, year } = query;

    const queryBuilder = this.leaveBalanceRepository.createQueryBuilder('lb');
    queryBuilder.leftJoinAndSelect('lb.employee', 'employee');
    queryBuilder.leftJoinAndSelect('employee.department', 'department');

    if (employeeId) {
      queryBuilder.andWhere('lb.employeeId = :employeeId', { employeeId });
    }
    if (employeeNo) {
      queryBuilder.andWhere('employee.employeeNo = :employeeNo', { employeeNo });
    }
    if (departmentId) {
      queryBuilder.andWhere('department.id = :departmentId', { departmentId });
    }
    if (leaveType) {
      queryBuilder.andWhere('lb.leaveType = :leaveType', { leaveType });
    }
    if (year) {
      queryBuilder.andWhere('lb.year = :year', { year });
    }

    queryBuilder.orderBy('lb.createdAt', 'DESC');
    queryBuilder.skip((page - 1) * pageSize).take(pageSize);

    const [list, total] = await queryBuilder.getManyAndCount();
    return createPaginatedResponse(list, total, page, pageSize);
  }

  async getEmployeeBalanceSummary(employeeId: string, year?: number): Promise<any[]> {
    const targetYear = year || new Date().getFullYear();

    const queryBuilder = this.leaveBalanceRepository.createQueryBuilder('lb');
    queryBuilder.leftJoinAndSelect('lb.employee', 'employee');
    queryBuilder.where('lb.employeeId = :employeeId', { employeeId });
    queryBuilder.andWhere('lb.year = :year', { year: targetYear });

    const balances = await queryBuilder.getMany();
    const result: any[] = [];

    const leaveTypes = Object.values(LeaveType);
    for (const type of leaveTypes) {
      const balance = balances.find((b) => b.leaveType === type);
      if (balance) {
        result.push({
          leaveType: type,
          totalDays: balance.totalDays,
          usedDays: balance.usedDays,
          frozenDays: balance.frozenDays,
          remainingDays: balance.remainingDays,
          expiredDays: balance.expiredDays,
          availableDays: Number((balance.totalDays - balance.usedDays - balance.frozenDays - balance.expiredDays).toFixed(1)),
          expireDate: balance.expireDate,
        });
      } else {
        result.push({
          leaveType: type,
          totalDays: 0,
          usedDays: 0,
          frozenDays: 0,
          remainingDays: 0,
          expiredDays: 0,
          availableDays: 0,
          expireDate: null,
        });
      }
    }

    return result;
  }

  async getEmployeeAnnualAndCompensatoryBalance(employeeId: string, year?: number): Promise<{
    annual: LeaveBalance;
    compensatory: LeaveBalance;
  }> {
    const targetYear = year || new Date().getFullYear();

    let annual = await this.leaveBalanceRepository.findOne({
      where: { employeeId, leaveType: LeaveType.ANNUAL, year: targetYear },
    });
    if (!annual) {
      annual = this.leaveBalanceRepository.create({
        employeeId,
        leaveType: LeaveType.ANNUAL,
        year: targetYear,
        totalDays: 0,
        usedDays: 0,
        frozenDays: 0,
        expiredDays: 0,
        remainingDays: 0,
      });
    }

    let compensatory = await this.leaveBalanceRepository.findOne({
      where: { employeeId, leaveType: LeaveType.COMPENSATORY, year: targetYear },
    });
    if (!compensatory) {
      compensatory = this.leaveBalanceRepository.create({
        employeeId,
        leaveType: LeaveType.COMPENSATORY,
        year: targetYear,
        totalDays: 0,
        usedDays: 0,
        frozenDays: 0,
        expiredDays: 0,
        remainingDays: 0,
      });
    }

    return { annual, compensatory };
  }

  async getAvailableBalance(employeeId: string, leaveType: LeaveType, year?: number): Promise<number> {
    const targetYear = year || new Date().getFullYear();
    const balance = await this.leaveBalanceRepository.findOne({
      where: { employeeId, leaveType, year: targetYear },
    });

    if (!balance) {
      return 0;
    }

    return Number(
      (balance.totalDays - balance.usedDays - balance.frozenDays - balance.expiredDays).toFixed(1),
    );
  }

  async grantLeaveBalance(
    dto: GrantLeaveBalanceDto,
    operatorId?: string,
    operatorName?: string,
  ): Promise<LeaveBalance> {
    const employee = await this.employeeRepository.findOne({ where: { id: dto.employeeId } });
    if (!employee) {
      throw new NotFoundException('员工不存在');
    }

    const existing = await this.leaveBalanceRepository.findOne({
      where: {
        employeeId: dto.employeeId,
        leaveType: dto.leaveType,
        year: dto.year,
      },
    });

    if (existing) {
      throw new BadRequestException('该年度该类型假额已存在，可使用调整接口进行修改');
    }

    const balance = this.leaveBalanceRepository.create({
      employeeId: dto.employeeId,
      leaveType: dto.leaveType,
      year: dto.year,
      totalDays: dto.totalDays,
      usedDays: 0,
      frozenDays: 0,
      expiredDays: 0,
      remainingDays: dto.totalDays,
      grantDate: dto.grantDate ? new Date(dto.grantDate) : new Date(),
      expireDate: dto.expireDate ? new Date(dto.expireDate) : new Date(dto.year, 11, 31),
      remark: dto.remark,
    });

    const saved = await this.leaveBalanceRepository.save(balance);

    await this.createBalanceChangeRecord({
      employeeId: dto.employeeId,
      leaveType: dto.leaveType,
      changeReason: BalanceChangeReason.GRANT,
      changeDays: dto.totalDays,
      balanceBefore: 0,
      balanceAfter: saved.remainingDays,
      operatorId,
      operatorName,
      remark: dto.changeReason || '授予假额',
    });

    await this.auditService.logChange({
      entityType: 'LeaveBalance',
      entityId: saved.id,
      changeType: AuditChangeType.CREATE,
      operatorId,
      operatorName,
      changeReason: dto.changeReason || '授予假额',
      newValue: saved,
    });

    return saved;
  }

  async adjustLeaveBalance(
    dto: AdjustLeaveBalanceDto,
    operatorId?: string,
    operatorName?: string,
  ): Promise<LeaveBalance> {
    let balance = await this.leaveBalanceRepository.findOne({
      where: {
        employeeId: dto.employeeId,
        leaveType: dto.leaveType,
        year: dto.year,
      },
    });

    if (!balance) {
      throw new NotFoundException('假额记录不存在，请先授予假额');
    }

    const oldValue = { ...balance };
    const balanceBefore = balance.remainingDays;

    const newTotalDays = balance.totalDays + dto.adjustDays;
    if (newTotalDays < 0) {
      throw new BadRequestException('调整后的总天数不能为负数');
    }

    if (dto.adjustDays < 0 && Math.abs(dto.adjustDays) > balance.remainingDays) {
      throw new BadRequestException('调整天数超过可用余额');
    }

    balance.totalDays = newTotalDays;
    balance.remainingDays = Number(
      (balance.totalDays - balance.usedDays - balance.frozenDays - balance.expiredDays).toFixed(1),
    );

    if (dto.remark) {
      balance.remark = dto.remark;
    }

    const saved = await this.leaveBalanceRepository.save(balance);

    await this.createBalanceChangeRecord({
      employeeId: dto.employeeId,
      leaveType: dto.leaveType,
      changeReason: BalanceChangeReason.ADJUST,
      changeDays: dto.adjustDays,
      balanceBefore,
      balanceAfter: saved.remainingDays,
      operatorId,
      operatorName,
      remark: dto.changeReason,
    });

    await this.auditService.logChange({
      entityType: 'LeaveBalance',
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

  async batchGrantLeaveBalance(
    dto: BatchGrantLeaveBalanceDto,
    operatorId?: string,
    operatorName?: string,
  ): Promise<{ successCount: number; failedCount: number; results: Array<{ employeeId: string; success: boolean; message?: string }> }> {
    const employeeQueryBuilder = this.employeeRepository.createQueryBuilder('e');
    employeeQueryBuilder.where('e.status = :status', { status: 'active' });

    if (dto.departmentIds && dto.departmentIds.length > 0) {
      employeeQueryBuilder.andWhere('e.departmentId IN (:...departmentIds)', {
        departmentIds: dto.departmentIds,
      });
    }

    const employees = await employeeQueryBuilder.getMany();

    const results: Array<{ employeeId: string; success: boolean; message?: string }> = [];
    let successCount = 0;
    let failedCount = 0;

    for (const employee of employees) {
      try {
        await this.grantLeaveBalance(
          {
            employeeId: employee.id,
            leaveType: dto.leaveType,
            year: dto.year,
            totalDays: dto.totalDays,
            grantDate: dto.grantDate,
            expireDate: dto.expireDate,
            remark: dto.remark,
            changeReason: '批量授予假额',
          },
          operatorId,
          operatorName,
        );
        results.push({ employeeId: employee.id, success: true });
        successCount++;
      } catch (error) {
        results.push({ employeeId: employee.id, success: false, message: error.message });
        failedCount++;
      }
    }

    return { successCount, failedCount, results };
  }

  async freezeBalance(
    employeeId: string,
    leaveType: LeaveType,
    days: number,
    leaveRequestId: string,
    year?: number,
  ): Promise<void> {
    const targetYear = year || new Date().getFullYear();
    const balance = await this.leaveBalanceRepository.findOne({
      where: { employeeId, leaveType, year: targetYear },
    });

    if (!balance) {
      throw new NotFoundException('假额记录不存在');
    }

    const available = balance.totalDays - balance.usedDays - balance.frozenDays - balance.expiredDays;
    if (days > available) {
      throw new BadRequestException('假额不足，无法冻结');
    }

    balance.frozenDays = Number((balance.frozenDays + days).toFixed(1));
    await this.leaveBalanceRepository.save(balance);
  }

  async unfreezeBalance(
    employeeId: string,
    leaveType: LeaveType,
    days: number,
    year?: number,
  ): Promise<void> {
    const targetYear = year || new Date().getFullYear();
    const balance = await this.leaveBalanceRepository.findOne({
      where: { employeeId, leaveType, year: targetYear },
    });

    if (!balance) {
      return;
    }

    balance.frozenDays = Math.max(0, Number((balance.frozenDays - days).toFixed(1)));
    await this.leaveBalanceRepository.save(balance);
  }

  async deductBalance(
    employeeId: string,
    leaveType: LeaveType,
    days: number,
    leaveRequestId: string,
    operatorId?: string,
    operatorName?: string,
    year?: number,
  ): Promise<void> {
    const targetYear = year || new Date().getFullYear();
    const balance = await this.leaveBalanceRepository.findOne({
      where: { employeeId, leaveType, year: targetYear },
    });

    if (!balance) {
      throw new NotFoundException('假额记录不存在');
    }

    if (days > balance.frozenDays) {
      throw new BadRequestException('冻结假额不足');
    }

    const balanceBefore = balance.remainingDays;
    balance.frozenDays = Number((balance.frozenDays - days).toFixed(1));
    balance.usedDays = Number((balance.usedDays + days).toFixed(1));
    balance.remainingDays = Number(
      (balance.totalDays - balance.usedDays - balance.frozenDays - balance.expiredDays).toFixed(1),
    );

    await this.leaveBalanceRepository.save(balance);

    await this.createBalanceChangeRecord({
      employeeId,
      leaveType,
      changeReason: BalanceChangeReason.USE,
      changeDays: -days,
      balanceBefore,
      balanceAfter: balance.remainingDays,
      leaveRequestId,
      operatorId,
      operatorName,
      remark: '扣除休假假额',
    });
  }

  async refundBalance(
    employeeId: string,
    leaveType: LeaveType,
    days: number,
    leaveRequestId: string,
    operatorId?: string,
    operatorName?: string,
    year?: number,
  ): Promise<void> {
    const targetYear = year || new Date().getFullYear();
    const balance = await this.leaveBalanceRepository.findOne({
      where: { employeeId, leaveType, year: targetYear },
    });

    if (!balance) {
      return;
    }

    const balanceBefore = balance.remainingDays;
    balance.usedDays = Math.max(0, Number((balance.usedDays - days).toFixed(1)));
    balance.remainingDays = Number(
      (balance.totalDays - balance.usedDays - balance.frozenDays - balance.expiredDays).toFixed(1),
    );

    await this.leaveBalanceRepository.save(balance);

    await this.createBalanceChangeRecord({
      employeeId,
      leaveType,
      changeReason: BalanceChangeReason.REFUND,
      changeDays: days,
      balanceBefore,
      balanceAfter: balance.remainingDays,
      leaveRequestId,
      operatorId,
      operatorName,
      remark: '退还休假假额',
    });
  }

  async getBalanceChangeRecords(
    employeeId: string,
    leaveType?: LeaveType,
    page: number = 1,
    pageSize: number = 20,
  ): Promise<PaginatedResponseDto<BalanceChangeRecord>> {
    const queryBuilder = this.balanceChangeRecordRepository.createQueryBuilder('bcr');
    queryBuilder.where('bcr.employeeId = :employeeId', { employeeId });

    if (leaveType) {
      queryBuilder.andWhere('bcr.leaveType = :leaveType', { leaveType });
    }

    queryBuilder.orderBy('bcr.createdAt', 'DESC');
    queryBuilder.skip((page - 1) * pageSize).take(pageSize);

    const [list, total] = await queryBuilder.getManyAndCount();
    return createPaginatedResponse(list, total, page, pageSize);
  }

  private async createBalanceChangeRecord(params: {
    employeeId: string;
    leaveType: LeaveType;
    changeReason: BalanceChangeReason;
    changeDays: number;
    balanceBefore: number;
    balanceAfter: number;
    leaveRequestId?: string;
    operatorId?: string;
    operatorName?: string;
    remark?: string;
  }): Promise<void> {
    const record = this.balanceChangeRecordRepository.create(params);
    await this.balanceChangeRecordRepository.save(record);
  }
}
