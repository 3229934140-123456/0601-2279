import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class PaginationDto {
  @ApiProperty({ description: '页码，从1开始', required: false, default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({ description: '每页条数', required: false, default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;
}

export class PaginatedResponseDto<T> {
  @ApiProperty({ description: '数据列表' })
  list: T[];

  @ApiProperty({ description: '总条数' })
  total: number;

  @ApiProperty({ description: '当前页码' })
  page: number;

  @ApiProperty({ description: '每页条数' })
  pageSize: number;

  @ApiProperty({ description: '总页数' })
  totalPages: number;

  @ApiProperty({ description: '是否有下一页' })
  hasNext: boolean;

  @ApiProperty({ description: '是否有上一页' })
  hasPrev: boolean;
}

export class ApiResponseDto<T> {
  @ApiProperty({ description: '响应代码，0表示成功' })
  code: number;

  @ApiProperty({ description: '响应消息' })
  message: string;

  @ApiProperty({ description: '响应数据' })
  data?: T;

  @ApiProperty({ description: '时间戳' })
  timestamp: number;
}

export function createSuccessResponse<T>(data?: T, message: string = 'success'): ApiResponseDto<T> {
  return {
    code: 0,
    message,
    data,
    timestamp: Date.now(),
  };
}

export function createErrorResponse(code: number, message: string): ApiResponseDto<null> {
  return {
    code,
    message,
    data: null,
    timestamp: Date.now(),
  };
}

export function createPaginatedResponse<T>(
  list: T[],
  total: number,
  page: number,
  pageSize: number,
): PaginatedResponseDto<T> {
  const totalPages = Math.ceil(total / pageSize);
  return {
    list,
    total,
    page,
    pageSize,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}
