import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsDateString,
  IsUUID,
  IsNotEmpty,
  Min,
} from 'class-validator';
import { LeaveType } from '../../../entities/leave-balance.entity';
import { LeaveDurationType, LeaveRequestStatus } from '../../../entities/leave-request.entity';
import { PaginationDto } from '../../../common/dto/common.dto';

export class CreateLeaveRequestDto {
  @ApiProperty({ description: '员工ID' })
  @IsUUID()
  employeeId: string;

  @ApiProperty({ description: '假类型', enum: LeaveType })
  @IsEnum(LeaveType)
  leaveType: LeaveType;

  @ApiProperty({ description: '请假时长类型', enum: LeaveDurationType, default: LeaveDurationType.FULL_DAY })
  @IsEnum(LeaveDurationType)
  @IsOptional()
  durationType?: LeaveDurationType;

  @ApiProperty({ description: '开始日期', example: '2026-01-15' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ description: '结束日期', example: '2026-01-16' })
  @IsDateString()
  endDate: string;

  @ApiProperty({ description: '请假总天数（工作日计算）', minimum: 0.5 })
  @IsNumber()
  @Min(0.5)
  totalDays: number;

  @ApiProperty({ description: '请假事由' })
  @IsString()
  @IsNotEmpty()
  reason: string;

  @ApiPropertyOptional({ description: '附件URL' })
  @IsOptional()
  @IsString()
  attachmentUrl?: string;

  @ApiProperty({ description: '审批人ID（直接主管）' })
  @IsUUID()
  approverId: string;
}

export class SubmitLeaveRequestDto {
  @ApiProperty({ description: '请假申请ID' })
  @IsUUID()
  requestId: string;
}

export class WithdrawLeaveRequestDto {
  @ApiProperty({ description: '请假申请ID' })
  @IsUUID()
  requestId: string;

  @ApiProperty({ description: '撤回原因' })
  @IsString()
  @IsNotEmpty()
  reason: string;
}

export class CancelLeaveRequestDto {
  @ApiProperty({ description: '请假申请ID' })
  @IsUUID()
  requestId: string;

  @ApiProperty({ description: '取消原因' })
  @IsString()
  @IsNotEmpty()
  cancelReason: string;
}

export class QueryLeaveRequestDto extends PaginationDto {
  @ApiPropertyOptional({ description: '申请单号' })
  @IsOptional()
  @IsString()
  requestNo?: string;

  @ApiPropertyOptional({ description: '员工ID' })
  @IsOptional()
  @IsUUID()
  employeeId?: string;

  @ApiPropertyOptional({ description: '员工姓名' })
  @IsOptional()
  @IsString()
  employeeName?: string;

  @ApiPropertyOptional({ description: '部门ID' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ description: '假类型', enum: LeaveType })
  @IsOptional()
  @IsEnum(LeaveType)
  leaveType?: LeaveType;

  @ApiPropertyOptional({ description: '申请状态', enum: LeaveRequestStatus })
  @IsOptional()
  @IsEnum(LeaveRequestStatus)
  status?: LeaveRequestStatus;

  @ApiPropertyOptional({ description: '审批人ID（待我审批的）' })
  @IsOptional()
  @IsUUID()
  approverId?: string;

  @ApiPropertyOptional({ description: '开始日期（过滤请假区间）', example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ description: '结束日期（过滤请假区间）', example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ description: '提交开始日期', example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  submittedFrom?: string;

  @ApiPropertyOptional({ description: '提交结束日期', example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  submittedTo?: string;
}

export class UpdateLeaveRequestDto {
  @ApiPropertyOptional({ description: '假类型', enum: LeaveType })
  @IsOptional()
  @IsEnum(LeaveType)
  leaveType?: LeaveType;

  @ApiPropertyOptional({ description: '请假时长类型', enum: LeaveDurationType })
  @IsOptional()
  @IsEnum(LeaveDurationType)
  durationType?: LeaveDurationType;

  @ApiPropertyOptional({ description: '开始日期', example: '2026-01-15' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: '结束日期', example: '2026-01-16' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ description: '请假总天数', minimum: 0.5 })
  @IsOptional()
  @IsNumber()
  @Min(0.5)
  totalDays?: number;

  @ApiPropertyOptional({ description: '请假事由' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ description: '附件URL' })
  @IsOptional()
  @IsString()
  attachmentUrl?: string;

  @ApiPropertyOptional({ description: '审批人ID' })
  @IsOptional()
  @IsUUID()
  approverId?: string;

  @ApiProperty({ description: '修改原因' })
  @IsString()
  @IsNotEmpty()
  changeReason: string;
}

export class ValidateLeaveRequestDto {
  @ApiProperty({ description: '员工ID' })
  @IsUUID()
  employeeId: string;

  @ApiProperty({ description: '假类型', enum: LeaveType })
  @IsEnum(LeaveType)
  leaveType: LeaveType;

  @ApiProperty({ description: '开始日期', example: '2026-01-15' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ description: '结束日期', example: '2026-01-16' })
  @IsDateString()
  endDate: string;

  @ApiProperty({ description: '请假时长类型', enum: LeaveDurationType, default: LeaveDurationType.FULL_DAY })
  @IsOptional()
  @IsEnum(LeaveDurationType)
  durationType?: LeaveDurationType;

  @ApiProperty({ description: '请假总天数', minimum: 0.5 })
  @IsNumber()
  @Min(0.5)
  totalDays: number;
}
