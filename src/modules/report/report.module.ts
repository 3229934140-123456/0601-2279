import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LeaveRequest } from '../../entities/leave-request.entity';
import { LeaveBalance } from '../../entities/leave-balance.entity';
import { Employee } from '../../entities/employee.entity';
import { Department } from '../../entities/department.entity';
import { Calendar } from '../../entities/calendar.entity';
import { TodoReminder } from '../../entities/todo-reminder.entity';
import { AuditLog } from '../../entities/audit-log.entity';
import { EmployeeSchedule } from '../../entities/employee-schedule.entity';
import { ReportController, TodoReminderController, AuditLogController } from './report.controller';
import { ReportService } from './report.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LeaveRequest,
      LeaveBalance,
      Employee,
      Department,
      Calendar,
      TodoReminder,
      AuditLog,
      EmployeeSchedule,
    ]),
  ],
  controllers: [ReportController, TodoReminderController, AuditLogController],
  providers: [ReportService],
  exports: [ReportService],
})
export class ReportModule {}
