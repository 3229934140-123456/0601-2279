import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LeaveRequest } from '../../entities/leave-request.entity';
import { ApprovalRecord } from '../../entities/approval-record.entity';
import { Employee } from '../../entities/employee.entity';
import { TodoReminder } from '../../entities/todo-reminder.entity';
import { ApprovalController } from './approval.controller';
import { ApprovalService } from './approval.service';
import { LeaveBalanceModule } from '../leave-balance/leave-balance.module';
import { AuditService } from '../../common/services/audit.service';
import { AuditLog } from '../../entities/audit-log.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LeaveRequest,
      ApprovalRecord,
      Employee,
      TodoReminder,
      AuditLog,
    ]),
    forwardRef(() => LeaveBalanceModule),
  ],
  controllers: [ApprovalController],
  providers: [ApprovalService, AuditService],
  exports: [ApprovalService],
})
export class ApprovalModule {}
