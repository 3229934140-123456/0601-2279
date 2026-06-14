import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsDateString,
  IsUUID,
  IsInt,
  Min,
  Max,
  IsArray,
} from 'class-validator';
import { LeaveType } from '../../../entities/leave-balance.entity';
import { TodoType, TodoPriority, TodoStatus } from '../../../entities/todo-reminder.entity';
import { PaginationDto } from '../../../common/dto/common.dto';

export class QueryLeaveDetailDto extends PaginationDto {
  @ApiPropertyOptional({ description: '员工ID' })
  @IsOptional()
  @IsUUID()
  employeeId?: string;

  @ApiPropertyOptional({ description: '员工工号' })
  @IsOptional()
  @IsString()
  employeeNo?: string;

  @ApiPropertyOptional({ description: '部门ID' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ description: '假类型', enum: LeaveType, isArray: true })
  @IsOptional()
  @IsArray()
  leaveTypes?: LeaveType[];

  @ApiPropertyOptional({ description: '请假开始日期（过滤区间）', example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ description: '请假结束日期（过滤区间）', example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ description: '年度' })
  @IsOptional()
  @IsInt()
  @Min(2000)
  year?: number;

  @ApiPropertyOptional({ description: '月份（1-12）' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;
}

export class MonthlyAbsenceSummaryDto {
  @ApiProperty({ description: '年份' })
  @IsInt()
  @Min(2000)
  year: number;

  @ApiProperty({ description: '月份（1-12）' })
  @IsInt()
  @Min(1)
  @Max(12)
  month: number;

  @ApiPropertyOptional({ description: '部门ID' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;
}

export class QueryTodoReminderDto extends PaginationDto {
  @ApiPropertyOptional({ description: '用户ID' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({ description: '待办类型', enum: TodoType })
  @IsOptional()
  @IsEnum(TodoType)
  type?: TodoType;

  @ApiPropertyOptional({ description: '优先级', enum: TodoPriority })
  @IsOptional()
  @IsEnum(TodoPriority)
  priority?: TodoPriority;

  @ApiPropertyOptional({ description: '状态', enum: TodoStatus })
  @IsOptional()
  @IsEnum(TodoStatus)
  status?: TodoStatus;

  @ApiPropertyOptional({ description: '关联的请假申请ID' })
  @IsOptional()
  @IsUUID()
  leaveRequestId?: string;
}

export class UpdateTodoStatusDto {
  @ApiProperty({ description: '新状态', enum: TodoStatus })
  @IsEnum(TodoStatus)
  status: TodoStatus;
}
