import {
  Controller,
  Get,
  Put,
  Patch,
  Query,
  Body,
  Param,
  Post,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ReportService } from './report.service';
import {
  QueryLeaveDetailDto,
  MonthlyAbsenceSummaryDto,
  QueryTodoReminderDto,
  UpdateTodoStatusDto,
} from './dto/report.dto';
import {
  ApiResponseDto,
  createSuccessResponse,
  PaginatedResponseDto,
} from '../../common/dto/common.dto';
import { TodoReminder } from '../../entities/todo-reminder.entity';
import { AuditLog } from '../../entities/audit-log.entity';

@ApiTags('报表统计')
@Controller('reports')
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  @Get('leave-detail')
  @ApiOperation({
    summary: '生成个人休假明细',
    description: '查询指定员工的休假明细记录，包含假额使用汇总和申请列表',
  })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getPersonalLeaveDetail(
    @Query() query: QueryLeaveDetailDto,
  ): Promise<ApiResponseDto<any>> {
    const result = await this.reportService.getPersonalLeaveDetail(query);
    return createSuccessResponse(result);
  }

  @Get('monthly-absence-summary')
  @ApiOperation({
    summary: '月度缺勤汇总',
    description: '统计指定月份的缺勤情况，支持按部门筛选，包含每位员工各类假的统计',
  })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getMonthlyAbsenceSummary(
    @Query() query: MonthlyAbsenceSummaryDto,
  ): Promise<ApiResponseDto<any>> {
    const result = await this.reportService.getMonthlyAbsenceSummary(query);
    return createSuccessResponse(result);
  }
}

@ApiTags('待办提醒')
@Controller('todo-reminders')
export class TodoReminderController {
  constructor(private readonly reportService: ReportService) {}

  @Get()
  @ApiOperation({
    summary: '查询待办提醒列表',
    description: '分页查询指定用户的待办提醒消息，支持按类型、优先级、状态筛选',
  })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getTodoReminders(
    @Query() query: QueryTodoReminderDto,
  ): Promise<ApiResponseDto<PaginatedResponseDto<TodoReminder>>> {
    const result = await this.reportService.getTodoReminders(query);
    return createSuccessResponse(result);
  }

  @Get('summary/:userId')
  @ApiOperation({
    summary: '获取待办提醒统计',
    description: '获取指定用户的待办提醒统计信息：未读数、总数、按类型和优先级分布',
  })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getTodoSummary(
    @Param('userId') userId: string,
  ): Promise<ApiResponseDto<{
    unreadCount: number;
    totalCount: number;
    byType: Record<string, number>;
    byPriority: Record<string, number>;
  }>> {
    const result = await this.reportService.getTodoSummary(userId);
    return createSuccessResponse(result);
  }

  @Put(':todoId/status')
  @ApiOperation({ summary: '更新待办提醒状态', description: '更新指定待办提醒的状态（已读/已处理/忽略）' })
  @ApiResponse({ status: 200, description: '更新成功' })
  async updateTodoStatus(
    @Param('todoId') todoId: string,
    @Body() dto: UpdateTodoStatusDto,
  ): Promise<ApiResponseDto<TodoReminder>> {
    const result = await this.reportService.updateTodoStatus(todoId, dto);
    return createSuccessResponse(result, '状态更新成功');
  }

  @Post('mark-all-read/:userId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '批量标记所有消息为已读', description: '将指定用户的所有未读消息标记为已读' })
  @ApiResponse({ status: 200, description: '批量更新成功' })
  async batchMarkTodosAsRead(
    @Param('userId') userId: string,
  ): Promise<ApiResponseDto<{ updatedCount: number }>> {
    const result = await this.reportService.batchMarkTodosAsRead(userId);
    return createSuccessResponse(result, `已将${result.updatedCount}条消息标记为已读`);
  }
}

@ApiTags('审计日志')
@Controller('audit-logs')
export class AuditLogController {
  constructor(private readonly reportService: ReportService) {}

  @Get()
  @ApiOperation({
    summary: '查询审计日志',
    description: '分页查询所有变更记录，支持按实体类型、实体ID筛选，保留每次变更的原因说明',
  })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getAuditLogs(
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
  ): Promise<ApiResponseDto<PaginatedResponseDto<AuditLog>>> {
    const result = await this.reportService.getAuditLogs(entityType, entityId, page, pageSize);
    return createSuccessResponse(result);
  }
}
