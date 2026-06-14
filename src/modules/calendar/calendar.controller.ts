import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Query,
  Body,
  Param,
  Headers,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader } from '@nestjs/swagger';
import { CalendarService } from './calendar.service';
import {
  QueryCalendarDto,
  SetHolidayDto,
  SetAdjustedWorkdayDto,
  BatchSetCalendarDto,
  QueryEmployeesOnLeaveDto,
} from './dto/calendar.dto';
import {
  ApiResponseDto,
  createSuccessResponse,
  PaginatedResponseDto,
} from '../../common/dto/common.dto';
import { Calendar } from '../../entities/calendar.entity';

@ApiTags('日历查询')
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Get()
  @ApiOperation({ summary: '查询日历', description: '分页查询日历信息，支持按日期范围、年份、月份、类型筛选' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getCalendar(
    @Query() query: QueryCalendarDto,
  ): Promise<ApiResponseDto<PaginatedResponseDto<Calendar>>> {
    const result = await this.calendarService.getCalendar(query);
    return createSuccessResponse(result);
  }

  @Get('date/:date')
  @ApiOperation({ summary: '查询指定日期信息', description: '获取指定日期的详细日历信息（是否工作日、节假日等）' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getCalendarByDate(
    @Param('date') date: string,
  ): Promise<ApiResponseDto<Calendar>> {
    const result = await this.calendarService.getCalendarByDate(date);
    return createSuccessResponse(result);
  }

  @Post('holiday')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '设置节假日', description: '将指定日期设置为节假日，标记为非工作日' })
  @ApiHeader({ name: 'x-user-id', description: '操作人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '操作人姓名', required: false })
  @ApiResponse({ status: 200, description: '设置成功' })
  async setHoliday(
    @Body() dto: SetHolidayDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
  ): Promise<ApiResponseDto<Calendar>> {
    const result = await this.calendarService.setHoliday(dto, operatorId, operatorName);
    return createSuccessResponse(result, '节假日设置成功');
  }

  @Post('adjusted-workday')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '设置调休工作日', description: '将周末日期设置为调休工作日（补班）' })
  @ApiHeader({ name: 'x-user-id', description: '操作人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '操作人姓名', required: false })
  @ApiResponse({ status: 200, description: '设置成功' })
  async setAdjustedWorkday(
    @Body() dto: SetAdjustedWorkdayDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
  ): Promise<ApiResponseDto<Calendar>> {
    const result = await this.calendarService.setAdjustedWorkday(dto, operatorId, operatorName);
    return createSuccessResponse(result, '调休工作日设置成功');
  }

  @Put('reset/:date')
  @ApiOperation({ summary: '重置日期为默认设置', description: '将指定日期重置为默认状态（工作日或周末）' })
  @ApiHeader({ name: 'x-user-id', description: '操作人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '操作人姓名', required: false })
  @ApiResponse({ status: 200, description: '重置成功' })
  async resetDateToDefault(
    @Param('date') date: string,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
  ): Promise<ApiResponseDto<Calendar>> {
    const result = await this.calendarService.resetDateToDefault(date, operatorId, operatorName);
    return createSuccessResponse(result, '日期重置成功');
  }

  @Post('batch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '批量设置日历', description: '批量设置多个日期的类型' })
  @ApiHeader({ name: 'x-user-id', description: '操作人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '操作人姓名', required: false })
  @ApiResponse({ status: 200, description: '批量设置完成' })
  async batchSetCalendar(
    @Body() dto: BatchSetCalendarDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
  ): Promise<ApiResponseDto<{ successCount: number; failedCount: number }>> {
    const result = await this.calendarService.batchSetCalendar(dto, operatorId, operatorName);
    return createSuccessResponse(result, '批量设置完成');
  }

  @Get('employees-on-leave')
  @ApiOperation({
    summary: '查询在休人员',
    description: '查询指定日期或日期范围内的在休人员列表，支持按部门筛选',
  })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getEmployeesOnLeave(
    @Query() query: QueryEmployeesOnLeaveDto,
  ): Promise<ApiResponseDto<any>> {
    const result = await this.calendarService.getEmployeesOnLeave(query);
    return createSuccessResponse(result);
  }

  @Get('department-on-leave-summary/:departmentId')
  @ApiOperation({
    summary: '按部门查看在休人员统计',
    description: '查询指定部门在指定日期的在休人员统计，包含出勤率',
  })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getDepartmentOnLeaveSummary(
    @Param('departmentId') departmentId: string,
    @Query('date') date?: string,
  ): Promise<ApiResponseDto<{
    departmentId: string;
    departmentName: string;
    date: string;
    totalEmployees: number;
    onLeaveCount: number;
    onLeaveEmployees: any[];
    attendanceRate: number;
  }>> {
    const result = await this.calendarService.getDepartmentOnLeaveSummary(departmentId, date);
    return createSuccessResponse(result);
  }

  @Get('workdays')
  @ApiOperation({
    summary: '计算工作日数量',
    description: '计算指定日期范围内的工作日、节假日、周末天数统计',
  })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getWorkdaysBetween(
    @Query('dateFrom') dateFrom: string,
    @Query('dateTo') dateTo: string,
  ): Promise<ApiResponseDto<{ workdays: number; holidays: number; weekends: number; total: number }>> {
    const result = await this.calendarService.getWorkdaysBetween(dateFrom, dateTo);
    return createSuccessResponse(result);
  }
}
