import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LeaveBalance } from '../../entities/leave-balance.entity';
import { Employee } from '../../entities/employee.entity';
import { BalanceChangeRecord } from '../../entities/balance-change-record.entity';
import { LeaveBalanceController } from './leave-balance.controller';
import { LeaveBalanceService } from './leave-balance.service';
import { AuditService } from '../../common/services/audit.service';
import { AuditLog } from '../../entities/audit-log.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([LeaveBalance, Employee, BalanceChangeRecord, AuditLog]),
  ],
  controllers: [LeaveBalanceController],
  providers: [LeaveBalanceService, AuditService],
  exports: [LeaveBalanceService],
})
export class LeaveBalanceModule {}
