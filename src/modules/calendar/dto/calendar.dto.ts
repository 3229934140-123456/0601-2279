import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsDateString, IsUUID, IsInt, Min, IsArray, ArrayNotEmpty, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CalendarType } from '../../../entities/calendar.entity';
import { PaginationDto } from '../../../common/dto/common.dto';

export class QueryCalendarDto extends PaginationDto {
  @ApiPropertyOptional({ description: '开始日期', example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ description: '结束日期', example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ description: '年份' })
  @IsOptional()
  @IsInt()
  @Min(2000)
  year?: number;

  @ApiPropertyOptional({ description: '月份（1-12）' })
  @IsOptional()
  @IsInt()
  @Min(1)
  month?: number;

  @ApiPropertyOptional({ description: '日期类型', enum: CalendarType })
  @IsOptional()
  @IsEnum(CalendarType)
  type?: CalendarType;

  @ApiPropertyOptional({ description: '是否节假日' })
  @IsOptional()
  isHoliday?: boolean;

  @ApiPropertyOptional({ description: '是否工作日' })
  @IsOptional()
  isWorkday?: boolean;
}

export class SetHolidayDto {
  @ApiProperty({ description: '日期', example: '2026-01-01' })
  @IsDateString()
  date: string;

  @ApiProperty({ description: '节假日名称' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  remark?: string;
}

export class SetAdjustedWorkdayDto {
  @ApiProperty({ description: '日期', example: '2026-02-28' })
  @IsDateString()
  date: string;

  @ApiProperty({ description: '调休说明（对应哪个节假日调班）' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: '备注' })
  @IsOptional()
  @IsString()
  remark?: string;
}

export class BatchSetCalendarDto {
  @ApiProperty({ description: '日历设置列表', type: [Object] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => Object)
  items: Array<{
    date: string;
    type: CalendarType;
    name?: string;
    remark?: string;
  }>;
}

export class QueryEmployeesOnLeaveDto {
  @ApiPropertyOptional({ description: '查询日期', example: '2026-06-14' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ description: '开始日期（查询区间）', example: '2026-06-01' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ description: '结束日期（查询区间）', example: '2026-06-30' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ description: '部门ID' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ description: '员工ID' })
  @IsOptional()
  @IsUUID()
  employeeId?: string;
}
