import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IsBoolean, IsDateString, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { AuthGuard, CurrentUser } from './auth';
import { DeliveryProjectsService } from './delivery-projects.service';

class CreateDeliveryProjectDto { @IsString() @MaxLength(60) projectNumber!: string; @IsString() customerId!: string; @IsOptional() @IsString() @MaxLength(160) projectName?: string; @IsString() projectType!: string; @IsString() propertyAddress!: string; @IsOptional() @IsString() description?: string; @IsOptional() @IsDateString() startDate?: string; @IsOptional() @IsDateString() estimatedCompletionDate?: string; @IsOptional() @IsString() companyId?: string; }
class UpdateDeliveryProjectDto { @IsOptional() @IsString() projectName?: string; @IsOptional() @IsString() projectType?: string; @IsOptional() @IsString() propertyAddress?: string; @IsOptional() @IsString() description?: string; @IsOptional() @IsDateString() startDate?: string; @IsOptional() @IsDateString() estimatedCompletionDate?: string; @IsOptional() @IsDateString() actualCompletionDate?: string; }
class MilestoneDto { @IsString() name!: string; @IsOptional() @IsString() description?: string; @IsOptional() @IsDateString() dueDate?: string; @IsOptional() @IsDateString() completedAt?: string; @IsOptional() @IsBoolean() isPublishedToClient?: boolean; @IsOptional() @IsInt() @Min(0) sortOrder?: number; }
class TaskDto { @IsString() title!: string; @IsOptional() @IsString() description?: string; @IsOptional() @IsString() milestoneId?: string; @IsOptional() @IsString() status?: string; @IsOptional() @IsString() assignedMembershipId?: string; @IsOptional() @IsDateString() dueDate?: string; }
class ProgressDto { @IsString() @MaxLength(4000) summary!: string; @IsOptional() @IsInt() @Min(0) @Max(100) percentComplete?: number; }
class DocumentDto { @IsString() name!: string; @IsString() storageKey!: string; @IsOptional() @IsString() mimeType?: string; }
class StatusDto { @IsString() nextStatus!: string; }
class AssignmentDto { @IsString() membershipId!: string; }

@Controller('delivery-projects')
@UseGuards(AuthGuard)
export class DeliveryProjectsController {
  constructor(private service: DeliveryProjectsService) {}
  @Get() list(@CurrentUser() user: any, @Query('companyId') companyId?: string, @Query('page') page?: string, @Query('pageSize') pageSize?: string) { return this.service.list(user.id, companyId, page, pageSize); }
  @Post() create(@CurrentUser() user: any, @Body() dto: CreateDeliveryProjectDto) { return this.service.create(user.id, dto); }
  @Get(':id') detail(@CurrentUser() user: any, @Param('id') id: string) { return this.service.detail(user.id, id); }
  @Patch(':id') update(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: UpdateDeliveryProjectDto) { return this.service.update(user.id, id, dto); }
  @Post(':id/assignments') assign(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: AssignmentDto) { return this.service.assign(user.id, id, dto.membershipId); }
  @Post(':id/milestones') milestone(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: MilestoneDto) { return this.service.milestone(user.id, id, dto); }
  @Patch(':id/milestones/:milestoneId') milestoneUpdate(@CurrentUser() user: any, @Param('id') id: string, @Param('milestoneId') milestoneId: string, @Body() dto: MilestoneDto) { return this.service.milestoneUpdate(user.id, id, milestoneId, dto); }
  @Post(':id/tasks') task(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: TaskDto) { return this.service.task(user.id, id, dto); }
  @Post(':id/progress') progress(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: ProgressDto) { return this.service.progress(user.id, id, dto); }
  @Patch(':id/progress/:progressId/publish') publishProgress(@CurrentUser() user: any, @Param('id') id: string, @Param('progressId') progressId: string) { return this.service.publishProgress(user.id, id, progressId); }
  @Post(':id/documents') document(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: DocumentDto) { return this.service.document(user.id, id, dto); }
  @Get(':id/activity') activity(@CurrentUser() user: any, @Param('id') id: string) { return this.service.detail(user.id, id).then((x: any) => x.activities ?? []); }
  @Post(':id/status') status(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: StatusDto) { return this.service.status(user.id, id, dto.nextStatus); }
}
