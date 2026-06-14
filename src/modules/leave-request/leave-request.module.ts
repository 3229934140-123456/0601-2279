import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LeaveRequest } from '../../entities/leave-request.entity';
import { Employee } from '../../entities/employee.entity';
import { ApprovalRecord } from '../../entities/approval-record.entity';
import { Calendar } from '../../entities/calendar.entity';
import { EmployeeSchedule } from '../../entities/employee-schedule.entity';
import { TodoReminder } from '../../entities/todo-reminder.entity';
import { LeaveRequestController } from './leave-request.controller';
import { LeaveRequestService } from './leave-request.service';
import { LeaveBalanceModule } from '../leave-balance/leave-balance.module';
import { AuditService } from '../../common/services/audit.service';
import { AuditLog } from '../../entities/audit-log.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LeaveRequest,
      Employee,
      ApprovalRecord,
      Calendar,
      EmployeeSchedule,
      TodoReminder,
      AuditLog,
    ]),
    forwardRef(() => LeaveBalanceModule),
  ],
  controllers: [LeaveRequestController],
  providers: [LeaveRequestService, AuditService],
  exports: [LeaveRequestService],
})
export class LeaveRequestModule {}
