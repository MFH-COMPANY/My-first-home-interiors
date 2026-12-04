import { Body, Controller, Get, Param, Patch, Post, UseGuards, UseInterceptors, UploadedFile } from '@nestjs/common';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AuthGuard, CurrentUser } from './auth';
import { DesignerWorkspaceService } from './designer-workspace.service';
import { UploadsService } from './uploads.service';

class RevisionDto { @IsString() @MinLength(1) @MaxLength(200) name!: string; @IsString() @MinLength(1) @MaxLength(4000) summary!: string; @IsString() storageKey!: string; @IsOptional() @IsString() mimeType?: string; }
class ReviewDto { @IsIn(['CHANGES_REQUESTED', 'APPROVED']) decision!: 'CHANGES_REQUESTED' | 'APPROVED'; @IsOptional() @IsString() @MaxLength(4000) feedback?: string; }
class CommentDto { @IsString() @MinLength(1) @MaxLength(4000) comment!: string; @IsOptional() @IsString() revisionId?: string; }

@Controller('designer')
@UseGuards(AuthGuard)
export class DesignerWorkspaceController {
  constructor(private service: DesignerWorkspaceService, private uploads: UploadsService) {}

  @Get('workspace')
  workspace(@CurrentUser() user: any) { return this.service.get(user.id); }

  @Get('projects/:projectId') detail(@CurrentUser() user: any, @Param('projectId') projectId: string) { return this.service.detail(user.id, projectId); }

  @Post('projects/:projectId/revisions') revision(@CurrentUser() user: any, @Param('projectId') projectId: string, @Body() dto: RevisionDto) { return this.service.submitRevision(user.id, projectId, dto); }

  @Post('projects/:projectId/revisions/upload')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 50_000_000 } }))
  async uploadRevision(@CurrentUser() user: any, @Param('projectId') projectId: string, @UploadedFile() file: Express.Multer.File, @Body('name') name: string, @Body('summary') summary: string) {
    await this.service.assertAssignedProject(user.id, projectId);
    const upload = await this.uploads.savePrivateDeliveryUpload(file, projectId);
    return this.service.submitRevision(user.id, projectId, { name: name || file.originalname, summary, storageKey: upload.storageKey, mimeType: upload.mimeType });
  }

  @Patch('projects/:projectId/revisions/:revisionId/review') review(@CurrentUser() user: any, @Param('projectId') projectId: string, @Param('revisionId') revisionId: string, @Body() dto: ReviewDto) { return this.service.reviewRevision(user.id, projectId, revisionId, dto.decision, dto.feedback); }

  @Patch('projects/:projectId/revisions/:revisionId/finalize') finalize(@CurrentUser() user: any, @Param('projectId') projectId: string, @Param('revisionId') revisionId: string) { return this.service.finalizeRevision(user.id, projectId, revisionId); }

  @Patch('projects/:projectId/revisions/:revisionId/publish') publish(@CurrentUser() user: any, @Param('projectId') projectId: string, @Param('revisionId') revisionId: string) { return this.service.publishRevision(user.id, projectId, revisionId); }

  @Post('projects/:projectId/comments') comment(@CurrentUser() user: any, @Param('projectId') projectId: string, @Body() dto: CommentDto) { return this.service.comment(user.id, projectId, dto.comment, dto.revisionId); }

  @Get('projects/:projectId/revisions/:revisionId/file')
  async file(@CurrentUser() user: any, @Param('projectId') projectId: string, @Param('revisionId') revisionId: string) { const document = await this.service.revisionStorageKey(user.id, projectId, revisionId); return this.uploads.getPrivateDeliveryUpload(document); }
}
