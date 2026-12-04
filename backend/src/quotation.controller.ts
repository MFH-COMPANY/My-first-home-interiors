import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { IsArray, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { AuthGuard, CurrentUser } from './auth';
import { QuotationService } from './quotation.service';

class BriefDto {
  @IsString() companyId!: string;
  @IsString() roomType!: string;
  @IsOptional() dimensions?: unknown;
  @IsOptional() preferredStyle?: string;
  @IsOptional() colourPreferences?: unknown;
  @IsOptional() @IsInt() @Min(0) budgetMinCents?: number;
  @IsOptional() @IsInt() @Min(0) budgetMaxCents?: number;
  @IsOptional() requiredFurniture?: unknown;
  @IsOptional() requiredMaterials?: unknown;
  @IsOptional() specialRequirements?: string;
  @IsOptional() location?: string;
  @IsOptional() projectDetails?: unknown;
  @IsOptional() @IsArray() uploadIds?: string[];
}

class QuoteDto { @IsString() briefId!: string; @IsArray() packages!: any[]; @IsOptional() @IsString() expiresAt?: string; }
class NoteDto { @IsOptional() @IsString() note?: string; }

@Controller()
@UseGuards(AuthGuard)
export class QuotationController {
  constructor(private service: QuotationService) {}
  @Post('customer/design-briefs') createBrief(@CurrentUser() user: any, @Body() dto: BriefDto) { return this.service.createBrief(user.id, dto); }
  @Post('customer/design-briefs/:id/analyze') analyze(@CurrentUser() user: any, @Param('id') id: string) { return this.service.analyzeBrief(user.id, id); }
  @Get('customer/quotations') customerList(@CurrentUser() user: any) { return this.service.customerList(user.id); }
  @Post('customer/quotations/:id/accept') accept(@CurrentUser() user: any, @Param('id') id: string) { return this.service.accept(user.id, id); }
  @Post('customer/quotations/:id/decline') decline(@CurrentUser() user: any, @Param('id') id: string) { return this.service.decline(user.id, id); }
  @Post('customer/quotations/:id/request-changes') customerChanges(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: NoteDto) { return this.service.customerChangeRequest(user.id, id, dto.note); }
  @Get('quotations') list(@CurrentUser() user: any) { return this.service.listForStaff(user.id); }
  @Post('quotations') create(@CurrentUser() user: any, @Body() dto: QuoteDto) { return this.service.createQuotation(user.id, dto); }
  @Post('quotations/:id/submit') submit(@CurrentUser() user: any, @Param('id') id: string) { return this.service.submit(user.id, id); }
  @Post('quotations/:id/approve') approve(@CurrentUser() user: any, @Param('id') id: string) { return this.service.approve(user.id, id); }
  @Post('quotations/:id/reject') reject(@CurrentUser() user: any, @Param('id') id: string) { return this.service.reject(user.id, id); }
  @Post('quotations/:id/request-changes') changes(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: NoteDto) { return this.service.requestChanges(user.id, id, dto.note); }
}
