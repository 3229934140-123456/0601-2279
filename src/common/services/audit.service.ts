import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog, AuditChangeType } from '../../entities/audit-log.entity';

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditLogRepository: Repository<AuditLog>,
  ) {}

  async logChange(params: {
    entityType: string;
    entityId: string;
    changeType: AuditChangeType;
    operatorId?: string;
    operatorName?: string;
    fieldName?: string;
    oldValue?: any;
    newValue?: any;
    changeReason?: string;
    clientIp?: string;
  }): Promise<void> {
    const log = new AuditLog();
    log.entityType = params.entityType;
    log.entityId = params.entityId;
    log.changeType = params.changeType;
    log.operatorId = params.operatorId;
    log.operatorName = params.operatorName;
    log.fieldName = params.fieldName;
    log.oldValue = params.oldValue ? JSON.stringify(params.oldValue) : null;
    log.newValue = params.newValue ? JSON.stringify(params.newValue) : null;
    log.changeReason = params.changeReason;
    log.clientIp = params.clientIp;

    await this.auditLogRepository.save(log);
  }

  async logStatusChange(
    entityType: string,
    entityId: string,
    oldStatus: string,
    newStatus: string,
    changeReason: string,
    operatorId?: string,
    operatorName?: string,
    clientIp?: string,
  ): Promise<void> {
    await this.logChange({
      entityType,
      entityId,
      changeType: AuditChangeType.STATUS_CHANGE,
      fieldName: 'status',
      oldValue: oldStatus,
      newValue: newStatus,
      changeReason,
      operatorId,
      operatorName,
      clientIp,
    });
  }

  async getAuditLogs(
    entityType?: string,
    entityId?: string,
    page: number = 1,
    pageSize: number = 20,
  ): Promise<{ list: AuditLog[]; total: number }> {
    const queryBuilder = this.auditLogRepository.createQueryBuilder('audit_log');

    if (entityType) {
      queryBuilder.andWhere('audit_log.entityType = :entityType', { entityType });
    }
    if (entityId) {
      queryBuilder.andWhere('audit_log.entityId = :entityId', { entityId });
    }

    queryBuilder.orderBy('audit_log.createdAt', 'DESC');
    queryBuilder.skip((page - 1) * pageSize).take(pageSize);

    const [list, total] = await queryBuilder.getManyAndCount();
    return { list, total };
  }
}
