import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Param,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader } from '@nestjs/swagger';
import { ApprovalService } from './approval.service';
import {
  ApproveLeaveRequestDto,
  RejectLeaveRequestDto,
  TransferApprovalDto,
  QueryPendingApprovalDto,
  QueryApprovalHistoryDto,
} from './dto/approval.dto';
import {
  ApiResponseDto,
  createSuccessResponse,
  PaginatedResponseDto,
} from '../../common/dto/common.dto';
import { LeaveRequest } from '../../entities/leave-request.entity';
import { ApprovalRecord } from '../../entities/approval-record.entity';

@ApiTags('审批流转')
@Controller('approvals')
export class ApprovalController {
  constructor(private readonly approvalService: ApprovalService) {}

  @Post('approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '通过请假申请', description: '主管审批通过请假申请，同时扣除对应假额，并记录审批意见' })
  @ApiHeader({ name: 'x-user-id', description: '审批人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '审批人姓名', required: false })
  @ApiResponse({ status: 200, description: '审批通过成功' })
  async approveLeaveRequest(
    @Body() dto: ApproveLeaveRequestDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
    @Ip() clientIp?: string,
  ): Promise<ApiResponseDto<LeaveRequest>> {
    const result = await this.approvalService.approveLeaveRequest(
      dto,
      operatorId,
      operatorName,
      clientIp,
    );
    return createSuccessResponse(result, '审批通过成功');
  }

  @Post('reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '拒绝请假申请', description: '主管拒绝请假申请，释放已冻结的假额，并记录拒绝原因' })
  @ApiHeader({ name: 'x-user-id', description: '审批人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '审批人姓名', required: false })
  @ApiResponse({ status: 200, description: '审批拒绝成功' })
  async rejectLeaveRequest(
    @Body() dto: RejectLeaveRequestDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
    @Ip() clientIp?: string,
  ): Promise<ApiResponseDto<LeaveRequest>> {
    const result = await this.approvalService.rejectLeaveRequest(
      dto,
      operatorId,
      operatorName,
      clientIp,
    );
    return createSuccessResponse(result, '审批拒绝成功');
  }

  @Post('transfer')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '转批请假申请', description: '主管将请假申请转交给其他人审批，并记录转批意见' })
  @ApiHeader({ name: 'x-user-id', description: '当前审批人ID', required: false })
  @ApiHeader({ name: 'x-user-name', description: '当前审批人姓名', required: false })
  @ApiResponse({ status: 200, description: '转批成功' })
  async transferApproval(
    @Body() dto: TransferApprovalDto,
    @Headers('x-user-id') operatorId?: string,
    @Headers('x-user-name') operatorName?: string,
    @Ip() clientIp?: string,
  ): Promise<ApiResponseDto<LeaveRequest>> {
    const result = await this.approvalService.transferApproval(
      dto,
      operatorId,
      operatorName,
      clientIp,
    );
    return createSuccessResponse(result, '转批成功');
  }

  @Get('pending')
  @ApiOperation({ summary: '查询待我审批列表', description: '分页查询指定审批人待处理的请假申请列表' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getPendingApprovals(
    @Query() query: QueryPendingApprovalDto,
  ): Promise<ApiResponseDto<PaginatedResponseDto<LeaveRequest>>> {
    const result = await this.approvalService.getPendingApprovals(query);
    return createSuccessResponse(result);
  }

  @Get('history')
  @ApiOperation({ summary: '查询审批历史记录', description: '分页查询审批人处理过的审批历史记录' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getApprovalHistory(
    @Query() query: QueryApprovalHistoryDto,
  ): Promise<ApiResponseDto<PaginatedResponseDto<ApprovalRecord>>> {
    const result = await this.approvalService.getApprovalHistory(query);
    return createSuccessResponse(result);
  }

  @Get('statistics/:approverId')
  @ApiOperation({ summary: '获取审批统计数据', description: '获取指定审批人的统计数据：待审批数、今日已处理数等' })
  @ApiResponse({ status: 200, description: '查询成功' })
  async getApprovalStatistics(
    @Param('approverId') approverId: string,
  ): Promise<ApiResponseDto<{
    pending: number;
    approvedToday: number;
    rejectedToday: number;
    transferredToday: number;
    totalProcessed: number;
  }>> {
    const result = await this.approvalService.getApprovalStatistics(approverId);
    return createSuccessResponse(result);
  }
}
