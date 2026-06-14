import { Controller, Get, Post, Put, Query, Body, Param, Headers, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader } from '@nestjs/swagger';
import { LeaveBalanceService } from './leave-balance.service';
import {
  QueryLeaveBalanceDto,
  GrantLeaveBalanceDto,
  AdjustLeaveBalanceDto,
  BatchGrantLeaveBalanceDto,
} from './dto/leave-balance.dto';
import {
  ApiResponseDto,
  createSuccessResponse,
  PaginatedResponseDto,
} from '../../common/dto/common.dto';
import { LeaveBalance, LeaveType } from '../../entities/leave-balance.entity';
import { BalanceChangeRecord } from '../../entities/balance-change-record.entity';

@ApiTags('员工假额')
@Controller('leave-balances')
export class LeaveBalanceController {
  constructor(private readonly leaveBalanceService: LeaveBalanceService) {}

  @Get()
  @ApiOperation({ summary: '查询假额列表', description: '分页查询员工假额，支持按员工、部门、假类型、年份筛选' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getLeaveBalances(
    @Query() query: QueryLeaveBalanceDto,
  ): Promise<ApiResponseDto<PaginatedResponseDto<LeaveBalance>>> {
    const result = await this.leaveBalanceService.getLeaveBalances(query);
    return createSuccessResponse(result);
  }

  @Get('employee/:employeeId/summary')
  @ApiOperation({ summary: '获取员工假额汇总', description: '获取指定员工所有类型假额的汇总信息' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getEmployeeBalanceSummary(
    @Param('employeeId') employeeId: string,
    @Query('year') year?: number,
  ): Promise<ApiResponseDto<any[]>> {
    const result = await this.leaveBalanceService.getEmployeeBalanceSummary(employeeId, year);
    return createSuccessResponse(result);
  }

  @Get('employee/:employeeId/annual-compensatory')
  @ApiOperation({ summary: '获取员工年假和调休余额', description: '获取指定员工的年假和调休假额详情' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getAnnualAndCompensatoryBalance(
    @Param('employeeId') employeeId: string,
    @Query('year') year?: number,
  ): Promise<ApiResponseDto<{ annual: LeaveBalance; compensatory: LeaveBalance }>> {
    const result = await this.leaveBalanceService.getEmployeeAnnualAndCompensatoryBalance(employeeId, year);
    return createSuccessResponse(result);
  }

  @Post('grant')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '授予员工假额', description: '为指定员工授予指定年度的假额' })
  @ApiHeader({ name: 'x-user-id', description: '操作人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '操作人姓名', required: false })
  @ApiResponse({ status: 200, description: '授予成功' })
  async grantLeaveBalance(
    @Body() dto: GrantLeaveBalanceDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
  ): Promise<ApiResponseDto<LeaveBalance>> {
    const result = await this.leaveBalanceService.grantLeaveBalance(dto, operatorId, operatorName);
    return createSuccessResponse(result, '假额授予成功');
  }

  @Put('adjust')
  @ApiOperation({ summary: '调整员工假额', description: '调整指定员工的假额，正数增加，负数减少' })
  @ApiHeader({ name: 'x-user-id', description: '操作人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '操作人姓名', required: false })
  @ApiResponse({ status: 200, description: '调整成功' })
  async adjustLeaveBalance(
    @Body() dto: AdjustLeaveBalanceDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
  ): Promise<ApiResponseDto<LeaveBalance>> {
    const result = await this.leaveBalanceService.adjustLeaveBalance(dto, operatorId, operatorName);
    return createSuccessResponse(result, '假额调整成功');
  }

  @Post('batch-grant')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '批量授予假额', description: '按部门批量为员工授予假额' })
  @ApiHeader({ name: 'x-user-id', description: '操作人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '操作人姓名', required: false })
  @ApiResponse({ status: 200, description: '批量授予完成' })
  async batchGrantLeaveBalance(
    @Body() dto: BatchGrantLeaveBalanceDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
  ): Promise<ApiResponseDto<{ successCount: number; failedCount: number; results: any[] }>> {
    const result = await this.leaveBalanceService.batchGrantLeaveBalance(dto, operatorId, operatorName);
    return createSuccessResponse(result, '批量授予完成');
  }

  @Get('employee/:employeeId/change-records')
  @ApiOperation({ summary: '查询假额变更记录', description: '查询指定员工的假额变更历史记录' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getBalanceChangeRecords(
    @Param('employeeId') employeeId: string,
    @Query('leaveType') leaveType?: LeaveType,
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
  ): Promise<ApiResponseDto<PaginatedResponseDto<BalanceChangeRecord>>> {
    const result = await this.leaveBalanceService.getBalanceChangeRecords(
      employeeId,
      leaveType,
      page,
      pageSize,
    );
    return createSuccessResponse(result);
  }
}
