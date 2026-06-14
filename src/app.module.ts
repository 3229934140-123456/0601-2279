import { Module, MiddlewareConsumer, NestModule, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';

import { RequestContextMiddleware } from './common/middleware/request-context.middleware';

import { Department } from './entities/department.entity';
import { Employee } from './entities/employee.entity';
import { LeaveBalance } from './entities/leave-balance.entity';
import { LeaveRequest } from './entities/leave-request.entity';
import { ApprovalRecord } from './entities/approval-record.entity';
import { Calendar } from './entities/calendar.entity';
import { EmployeeSchedule } from './entities/employee-schedule.entity';
import { AuditLog } from './entities/audit-log.entity';
import { BalanceChangeRecord } from './entities/balance-change-record.entity';
import { TodoReminder } from './entities/todo-reminder.entity';

import { LeaveBalanceModule } from './modules/leave-balance/leave-balance.module';
import { LeaveRequestModule } from './modules/leave-request/leave-request.module';
import { ApprovalModule } from './modules/approval/approval.module';
import { CalendarModule } from './modules/calendar/calendar.module';
import { ReportModule } from './modules/report/report.module';
import { SeedService } from './seed/seed.service';
import { AuditService } from './common/services/audit.service';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'sqljs',
      autoSave: true,
      location: join(process.cwd(), 'hr-leave.db'),
      entities: [
        Department,
        Employee,
        LeaveBalance,
        LeaveRequest,
        ApprovalRecord,
        Calendar,
        EmployeeSchedule,
        AuditLog,
        BalanceChangeRecord,
        TodoReminder,
      ],
      synchronize: true,
      logging: false,
    }),
    TypeOrmModule.forFeature([AuditLog, Department, Employee, LeaveBalance, Calendar]),
    LeaveBalanceModule,
    LeaveRequestModule,
    ApprovalModule,
    CalendarModule,
    ReportModule,
  ],
  controllers: [],
  providers: [SeedService, AuditService],
})
export class AppModule implements NestModule, OnModuleInit {
  constructor(private readonly seedService: SeedService) {}

  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }

  async onModuleInit() {
    console.log('Initializing seed data...');
    await this.seedService.initialize();
    console.log('Seed data initialization complete.');
  }
}
