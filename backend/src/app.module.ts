import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { PrismaService } from './prisma.service';
import { AuthController } from './auth.controller';
import { ProjectsController } from './projects.controller';
import { EnquiriesController } from './enquiries.controller';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';
import { RolesGuard } from './auth';
import { AdminController } from './admin.controller';
import { CatalogueController } from './catalogue.controller';
import { CatalogueVendorsController } from './catalogue-vendors.controller';
import { BookingsController } from './bookings.controller';
import { AdminWorkflowsController } from './admin-workflows.controller';
import { ChatController } from './chat.controller';
import { KnowledgeController } from './knowledge.controller';
import { AiService } from './ai.service';
import { CustomerController } from './customer.controller';
import { AuthorizationService } from './authorization.service';
import { PermissionGuard } from './authorization';
import { CompanyController } from './company.controller';
import { InvitationsController } from './invitations.controller';
import { InvitationDeliveryService } from './invitation-delivery.service';
import { HealthController } from './health.controller';
import { DeliveryProjectsController } from './delivery-projects.controller';
import { DeliveryProjectsService } from './delivery-projects.service';
import { QuotationController } from './quotation.controller';
import { QuotationService } from './quotation.service';
import { DesignerWorkspaceController } from './designer-workspace.controller';
import { DesignerWorkspaceService } from './designer-workspace.service';
import { PublicAssistantController } from './public-assistant.controller';

@Module({ imports:[ConfigModule.forRoot({isGlobal:true}), ThrottlerModule.forRoot([{ttl:60000,limit:100}]), JwtModule.registerAsync({global:true,inject:[ConfigService],useFactory:(config:ConfigService)=>({secret:config.getOrThrow('JWT_SECRET'),signOptions:{expiresIn:config.get('JWT_EXPIRES_IN','15m')}})})], controllers:[HealthController,AuthController,ProjectsController,EnquiriesController,UploadsController,BookingsController,CustomerController,AdminController,CatalogueController,CatalogueVendorsController,AdminWorkflowsController,ChatController,PublicAssistantController,KnowledgeController,CompanyController,InvitationsController,DeliveryProjectsController,QuotationController,DesignerWorkspaceController], providers:[PrismaService,UploadsService,RolesGuard,PermissionGuard,AuthorizationService,DeliveryProjectsService,AiService,QuotationService,InvitationDeliveryService,DesignerWorkspaceService,{ provide: APP_GUARD, useClass: ThrottlerGuard }] })
export class AppModule {}
