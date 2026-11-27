import { Controller, Get, Param, Post, UseGuards, UseInterceptors, UploadedFile, Body } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AuthGuard, CurrentUser, Roles, RolesGuard } from './auth';
import { UploadsService } from './uploads.service';
import { AuthorizationService } from './authorization.service';
import { PrismaService } from './prisma.service';

@Controller('uploads')
export class UploadsController {
  constructor(private uploads: UploadsService, private authorization: AuthorizationService, private prisma: PrismaService) {}
  @Get('room/:id') @UseGuards(AuthGuard) getRoom(@CurrentUser() user:any, @Param('id') id:string) { return this.uploads.getPrivateRoomUpload(user.id, id); }
  @Post('room') @UseGuards(AuthGuard) @UseInterceptors(FileInterceptor('file',{ storage: memoryStorage(), limits:{fileSize:25_000_000} })) upload(@CurrentUser() user:any,@UploadedFile() file:Express.Multer.File,@Body('consentAt') consentAt:string){ return this.uploads.savePrivateRoomUpload(user.id,file,consentAt); }
  @Post('admin') @UseGuards(AuthGuard, RolesGuard) @Roles('ADMIN') @UseInterceptors(FileInterceptor('file',{ storage: memoryStorage(), limits:{fileSize:50_000_000} })) async adminUpload(@CurrentUser() user:any,@UploadedFile() file:Express.Multer.File,@Body('entity') entity:'project'|'product',@Body('entityId') entityId:string,@Body('kind') kind?:string){
    if (entity === 'project') { const context = await this.authorization.requirePermission(user.id, 'projects.update'); await this.prisma.project.findFirstOrThrow({ where: { id: entityId, companyId: context.companyId }, select: { id: true } }); }
    else { await this.authorization.requirePermission(user.id, 'catalogue.manage'); await this.prisma.catalogueProduct.findUniqueOrThrow({ where: { id: entityId }, select: { id: true } }); }
    return this.uploads.saveAdminMedia(user.id,file,entity,entityId,kind);
  }
}
