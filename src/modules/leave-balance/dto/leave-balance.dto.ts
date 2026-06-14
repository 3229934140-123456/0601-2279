import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString, IsInt, Min, IsDateString } from 'class-validator';
import { LeaveType } from '../../../entities/leave-balance.entity';
import { PaginationDto } from '../../../common/dto/common.dto';

export class QueryLeaveBalanceDto extends PaginationDto {
  @ApiPropertyOptional({ description: '员工ID' })
  @IsOptional()
  @IsString()
  employeeId?: string;

  @ApiPropertyOptional({ description: '员工工号' })
  @IsOptional()
  @IsString()
  employeeNo?: string;

  @ApiPropertyOptional({ description: '部门ID' })
  @IsOptional()
  @IsString()
  departmentId?: string;

  @ApiPropertyOptional({
    description: '假类型',
    enum: LeaveType,
  })
  @IsOptional()
  @IsEnum(LeaveType)
  leaveType?: LeaveType;

  @ApiPropertyOptional({ description: '年份' })
  @IsOptional()
  @IsInt()
  year?: number;
}

export class GrantLeaveBalanceDto {
  @ApiProperty({ description: '员工ID' })
  @IsString()
  employeeId: string;

  @ApiProperty({ description: '假类型', enum: LeaveType })
  @IsEnum(LeaveType)
  leaveType: LeaveType;

  @ApiProperty({ description: '年份' })
  @IsInt()
  year: number;

  @ApiProperty({ description: '总天数', minimum: 0 })
  @IsNumber()
  @Min(0)
  totalDays: number;

  @ApiPropertyOptional({ description: '授予日期' })
  @IsOptional()
  @IsDateString()
  grantDate?: string;

  @ApiPropertyOptional({ description: '过期日期' })
  @IsOptional()
  @IsDateString()
  expireDate?: string;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  remark?: string;

  @ApiPropertyOptional({ description: '变更原因' })
  @IsOptional()
  @IsString()
  changeReason?: string;
}

export class AdjustLeaveBalanceDto {
  @ApiProperty({ description: '员工ID' })
  @IsString()
  employeeId: string;

  @ApiProperty({ description: '假类型', enum: LeaveType })
  @IsEnum(LeaveType)
  leaveType: LeaveType;

  @ApiProperty({ description: '年份' })
  @IsInt()
  year: number;

  @ApiProperty({ description: '调整天数，正数增加，负数减少' })
  @IsNumber()
  adjustDays: number;

  @ApiProperty({ description: '变更原因' })
  @IsString()
  changeReason: string;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  remark?: string;
}

export class BatchGrantLeaveBalanceDto {
  @ApiProperty({ description: '部门ID数组，空数组表示全部员工' })
  departmentIds: string[];

  @ApiProperty({ description: '假类型', enum: LeaveType })
  @IsEnum(LeaveType)
  leaveType: LeaveType;

  @ApiProperty({ description: '年份' })
  @IsInt()
  year: number;

  @ApiProperty({ description: '总天数', minimum: 0 })
  @IsNumber()
  @Min(0)
  totalDays: number;

  @ApiPropertyOptional({ description: '授予日期' })
  @IsOptional()
  @IsDateString()
  grantDate?: string;

  @ApiPropertyOptional({ description: '过期日期' })
  @IsOptional()
  @IsDateString()
  expireDate?: string;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  remark?: string;
}
