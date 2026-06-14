import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Query,
  Body,
  Param,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader } from '@nestjs/swagger';
import { LeaveRequestService } from './leave-request.service';
import {
  CreateLeaveRequestDto,
  SubmitLeaveRequestDto,
  WithdrawLeaveRequestDto,
  CancelLeaveRequestDto,
  QueryLeaveRequestDto,
  UpdateLeaveRequestDto,
  ValidateLeaveRequestDto,
} from './dto/leave-request.dto';
import {
  ApiResponseDto,
  createSuccessResponse,
  PaginatedResponseDto,
} from '../../common/dto/common.dto';
import { LeaveRequest } from '../../entities/leave-request.entity';
import { ApprovalRecord } from '../../entities/approval-record.entity';

@ApiTags('请假申请')
@Controller('leave-requests')
export class LeaveRequestController {
  constructor(private readonly leaveRequestService: LeaveRequestService) {}

  @Post()
  @ApiOperation({ summary: '创建请假申请（草稿）', description: '创建请假申请草稿，不会提交审批' })
  @ApiResponse({ status: 201, description: '创建成功' })
  async createLeaveRequest(
    @Body() dto: CreateLeaveRequestDto,
  ): Promise<ApiResponseDto<LeaveRequest>> {
    const result = await this.leaveRequestService.createLeaveRequest(dto);
    return createSuccessResponse(result, '请假申请创建成功');
  }

  @Put(':requestId')
  @ApiOperation({ summary: '修改请假申请', description: '修改草稿或已拒绝状态的请假申请' })
  @ApiHeader({ name: 'x-user-id', description: '操作人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '操作人姓名', required: false })
  @ApiResponse({ status: 200, description: '修改成功' })
  async updateLeaveRequest(
    @Param('requestId') requestId: string,
    @Body() dto: UpdateLeaveRequestDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
  ): Promise<ApiResponseDto<LeaveRequest>> {
    const result = await this.leaveRequestService.updateLeaveRequest(
      requestId,
      dto,
      operatorId,
      operatorName,
    );
    return createSuccessResponse(result, '请假申请修改成功');
  }

  @Post('submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '提交请假申请', description: '将草稿状态的请假申请提交审批，同时进行余额和日期校验' })
  @ApiHeader({ name: 'x-user-id', description: '操作人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '操作人姓名', required: false })
  @ApiResponse({ status: 200, description: '提交成功' })
  async submitLeaveRequest(
    @Body() dto: SubmitLeaveRequestDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
    @Ip() clientIp?: string,
  ): Promise<ApiResponseDto<LeaveRequest>> {
    const result = await this.leaveRequestService.submitLeaveRequest(
      dto,
      operatorId,
      operatorName,
      clientIp,
    );
    return createSuccessResponse(result, '请假申请提交成功');
  }

  @Post('withdraw')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '撤回未审批单据', description: '撤回待审批状态的请假申请，由申请人操作' })
  @ApiHeader({ name: 'x-user-id', description: '操作人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '操作人姓名', required: false })
  @ApiResponse({ status: 200, description: '撤回成功' })
  async withdrawLeaveRequest(
    @Body() dto: WithdrawLeaveRequestDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
    @Ip() clientIp?: string,
  ): Promise<ApiResponseDto<LeaveRequest>> {
    const result = await this.leaveRequestService.withdrawLeaveRequest(
      dto,
      operatorId,
      operatorName,
      clientIp,
    );
    return createSuccessResponse(result, '请假申请撤回成功');
  }

  @Post('cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '取消已通过假期', description: '取消已审批通过且未结束的假期，退还已扣假额' })
  @ApiHeader({ name: 'x-user-id', description: '操作人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '操作人姓名', required: false })
  @ApiResponse({ status: 200, description: '取消成功' })
  async cancelLeaveRequest(
    @Body() dto: CancelLeaveRequestDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
    @Ip() clientIp?: string,
  ): Promise<ApiResponseDto<LeaveRequest>> {
    const result = await this.leaveRequestService.cancelLeaveRequest(
      dto,
      operatorId,
      operatorName,
      clientIp,
    );
    return createSuccessResponse(result, '假期取消成功，已退还假额');
  }

  @Get()
  @ApiOperation({ summary: '查询请假申请列表', description: '分页查询请假申请，支持多条件筛选' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getLeaveRequests(
    @Query() query: QueryLeaveRequestDto,
  ): Promise<ApiResponseDto<PaginatedResponseDto<LeaveRequest>>> {
    const result = await this.leaveRequestService.getLeaveRequests(query);
    return createSuccessResponse(result);
  }

  @Get(':requestId')
  @ApiOperation({ summary: '获取请假申请详情', description: '获取请假申请的完整详情信息' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getLeaveRequestDetail(
    @Param('requestId') requestId: string,
  ): Promise<ApiResponseDto<LeaveRequest>> {
    const result = await this.leaveRequestService.getLeaveRequestDetail(requestId);
    return createSuccessResponse(result);
  }

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '请假申请预校验',
    description: '校验余额、日期、节假日、排班、重叠申请等，返回校验详情',
  })
  @ApiResponse({ status: 200, description: '校验完成' })
  async validateLeaveRequest(
    @Body() dto: ValidateLeaveRequestDto,
  ): Promise<ApiResponseDto<any>> {
    const result = await this.leaveRequestService.validateLeaveRequest(dto);
    return createSuccessResponse(result);
  }

  @Get(':requestId/approval-records')
  @ApiOperation({ summary: '获取审批流转记录', description: '获取指定请假申请的完整审批历史记录' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getApprovalRecords(
    @Param('requestId') requestId: string,
  ): Promise<ApiResponseDto<ApprovalRecord[]>> {
    const result = await this.leaveRequestService.getApprovalRecords(requestId);
    return createSuccessResponse(result);
  }
}
