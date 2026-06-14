import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID, IsNotEmpty, IsInt, Min } from 'class-validator';
import { PaginationDto } from '../../../common/dto/common.dto';
import { ApprovalAction } from '../../../entities/approval-record.entity';
import { LeaveRequestStatus } from '../../../entities/leave-request.entity';

export class ApproveLeaveRequestDto {
  @ApiProperty({ description: '请假申请ID' })
  @IsUUID()
  requestId: string;

  @ApiProperty({ description: '审批意见' })
  @IsString()
  @IsNotEmpty()
  approvalComment: string;

  @ApiPropertyOptional({ description: '审批顺序号，默认为1' })
  @IsOptional()
  @IsInt()
  @Min(1)
  approvalOrder?: number;
}

export class RejectLeaveRequestDto {
  @ApiProperty({ description: '请假申请ID' })
  @IsUUID()
  requestId: string;

  @ApiProperty({ description: '拒绝原因' })
  @IsString()
  @IsNotEmpty()
  approvalComment: string;

  @ApiPropertyOptional({ description: '审批顺序号，默认为1' })
  @IsOptional()
  @IsInt()
  @Min(1)
  approvalOrder?: number;
}

export class TransferApprovalDto {
  @ApiProperty({ description: '请假申请ID' })
  @IsUUID()
  requestId: string;

  @ApiProperty({ description: '转批目标审批人ID' })
  @IsUUID()
  targetApproverId: string;

  @ApiProperty({ description: '转批意见' })
  @IsString()
  @IsNotEmpty()
  approvalComment: string;
}

export class QueryPendingApprovalDto extends PaginationDto {
  @ApiPropertyOptional({ description: '审批人ID（当前登录用户）' })
  @IsOptional()
  @IsUUID()
  approverId?: string;

  @ApiPropertyOptional({ description: '申请状态（一般是pending_approval）', enum: LeaveRequestStatus })
  @IsOptional()
  @IsEnum(LeaveRequestStatus)
  status?: LeaveRequestStatus;

  @ApiPropertyOptional({ description: '员工姓名' })
  @IsOptional()
  @IsString()
  employeeName?: string;

  @ApiPropertyOptional({ description: '部门ID' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ description: '提交开始日期' })
  @IsOptional()
  @IsString()
  submittedFrom?: string;

  @ApiPropertyOptional({ description: '提交结束日期' })
  @IsOptional()
  @IsString()
  submittedTo?: string;
}

export class QueryApprovalHistoryDto extends PaginationDto {
  @ApiPropertyOptional({ description: '审批人ID' })
  @IsOptional()
  @IsUUID()
  approverId?: string;

  @ApiPropertyOptional({ description: '审批动作类型', enum: ApprovalAction })
  @IsOptional()
  @IsEnum(ApprovalAction)
  action?: ApprovalAction;

  @ApiPropertyOptional({ description: '请假申请ID' })
  @IsOptional()
  @IsUUID()
  leaveRequestId?: string;
}
