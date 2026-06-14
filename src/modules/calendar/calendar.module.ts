import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Calendar } from '../../entities/calendar.entity';
import { EmployeeSchedule } from '../../entities/employee-schedule.entity';
import { LeaveRequest } from '../../entities/leave-request.entity';
import { Employee } from '../../entities/employee.entity';
import { CalendarController } from './calendar.controller';
import { CalendarService } from './calendar.service';
import { AuditService } from '../../common/services/audit.service';
import { AuditLog } from '../../entities/audit-log.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Calendar,
      EmployeeSchedule,
      LeaveRequest,
      Employee,
      AuditLog,
    ]),
  ],
  controllers: [CalendarController],
  providers: [CalendarService, AuditService],
  exports: [CalendarService],
})
export class CalendarModule {}
