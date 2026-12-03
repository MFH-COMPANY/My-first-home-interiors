import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IsBoolean, IsDateString, IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { AuthGuard, CurrentUser } from './auth';
import { AuthorizationService } from './authorization.service';

class BookingDto { @IsString() @MinLength(2) name!: string; @IsEmail() email!: string; @IsString() @MinLength(7) phone!: string; @IsDateString() preferredAt!: string; @IsOptional() @IsString() projectId?: string; @IsOptional() @IsString() selectedDesignId?: string; @IsOptional() @IsString() originalRoomUploadId?: string; @IsOptional() @IsString() propertyType?: string; @IsOptional() @IsString() location?: string; @IsOptional() @IsString() @MaxLength(2000) notes?: string; @IsOptional() @IsString() aiConcept?: string; @IsOptional() catalogueRecommendations?: unknown; @IsOptional() @IsString() customerPreferences?: string; @IsOptional() @IsString() budgetInfo?: string; @IsOptional() @IsString() chatSummary?: string; @IsOptional() @IsBoolean() consentToShare?: boolean; }
class BookingAdminUpdateDto { @IsOptional() @IsString() assignedAdminId?: string; @IsOptional() @IsString() @MaxLength(4000) internalNotes?: string; }

@Controller('bookings')
export class BookingsController {
  constructor(private prisma: PrismaService, private authorization?: AuthorizationService) {}

  @Post() async create(@Body() dto: BookingDto, @CurrentUser() user?: any) {
    if (dto.consentToShare === false) throw new BadRequestException('Consent is required before sharing your design brief');
    const preferredAt = new Date(dto.preferredAt);
    if (preferredAt <= new Date()) throw new BadRequestException('Booking time must be in the future');
    if (!user?.id && (dto.selectedDesignId || dto.originalRoomUploadId)) {
      throw new BadRequestException('Authentication is required to attach a design or room upload');
    }
    if (user?.id) {
      if (dto.selectedDesignId) {
        const design = await this.prisma.generatedDesign.findFirst({ where: { id: dto.selectedDesignId, generation: { analysis: { roomUpload: { userId: user.id } } } }, select: { id: true } });
        if (!design) throw new BadRequestException('Selected design is not owned by this customer');
      }
      if (dto.originalRoomUploadId) {
        const upload = await this.prisma.roomUpload.findFirst({ where: { id: dto.originalRoomUploadId, userId: user.id }, select: { id: true } });
        if (!upload) throw new BadRequestException('Selected room upload is not owned by this customer');
      }
    }
    if (dto.projectId) {
      const project = await this.prisma.project.findFirst({ where: { id: dto.projectId, status: 'PUBLISHED', visibility: 'GLOBAL' }, select: { id: true } });
      if (!project) throw new BadRequestException('Project is not available for booking');
    }
    try {
      const booking = await this.prisma.$transaction(async tx => {
        const conflict = await tx.consultationBooking.findFirst({ where: { preferredAt, status: 'CONFIRMED' } });
        if (conflict) throw new BadRequestException('That consultation time is already confirmed');
        const { consentToShare, ...data } = dto;
        const booking = await tx.consultationBooking.create({ data: { ...data, email: dto.email.toLowerCase(), preferredAt, userId: user?.id, status: 'REQUESTED', consentAt: dto.consentToShare ? new Date() : null } as any, select: { id: true, userId: true, projectId: true, name: true, email: true, phone: true, preferredAt: true, propertyType: true, location: true, notes: true, status: true, createdAt: true, updatedAt: true } });
        return booking;
      }, { isolationLevel: 'Serializable' });
      await this.notifyBooking(booking);
      return booking;
    } catch (error: any) { if (error?.code === 'P2034') throw new BadRequestException('That consultation time was just booked'); throw error; }
  }
  private async notifyBooking(booking: any) {
    const webhook = process.env.BOOKING_NOTIFICATION_WEBHOOK_URL;
    if (!webhook || typeof fetch !== 'function') return;
    try { await fetch(webhook, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(process.env.BOOKING_NOTIFICATION_TOKEN ? { Authorization: `Bearer ${process.env.BOOKING_NOTIFICATION_TOKEN}` } : {}) }, body: JSON.stringify({ event: 'consultation.requested', booking }) }); } catch { /* booking remains successful; notifications can be retried by the provider */ }
  }

  @Get('mine') @UseGuards(AuthGuard) mine(@CurrentUser() user: any) { return this.prisma.consultationBooking.findMany({ where: { userId: user.id }, orderBy: { preferredAt: 'asc' }, select: { id: true, projectId: true, name: true, email: true, phone: true, preferredAt: true, propertyType: true, location: true, notes: true, status: true, createdAt: true, updatedAt: true, project: { select: { id: true, name: true, slug: true, status: true, coverImageUrl: true } } } }); }

  @Get() @UseGuards(AuthGuard) async list(@CurrentUser() user: any, @Query('status') status?: BookingStatus) { const context = await this.authorization?.requirePermission(user.id, 'bookings.read'); return this.prisma.consultationBooking.findMany({ where: { ...(status ? { status } : {}), assignedAdmin: { is: { user: { memberships: { some: { companyId: context!.companyId, status: 'ACTIVE' } } } } } }, orderBy: { preferredAt: 'asc' }, select: { id: true, userId: true, projectId: true, assignedAdminId: true, name: true, email: true, phone: true, preferredAt: true, propertyType: true, location: true, notes: true, status: true, createdAt: true, updatedAt: true, project: { select: { id: true, name: true, status: true } }, assignedAdmin: { select: { id: true, displayName: true } } } }); }
  @Patch(':id/status') @UseGuards(AuthGuard) async status(@Param('id') id: string, @Body('status') status: BookingStatus, @CurrentUser() user: any) {
    const context = await this.authorization?.requirePermission(user.id, 'bookings.update');
    if (!Object.values(BookingStatus).includes(status)) throw new BadRequestException('Invalid booking status');
    if (status === 'CONFIRMED') {
      const booking = await this.prisma.consultationBooking.findFirstOrThrow({ where: { id, assignedAdmin: { is: { user: { memberships: { some: { companyId: context!.companyId, status: 'ACTIVE' } } } } } } });
      const conflict = await this.prisma.consultationBooking.findFirst({ where: { id: { not: id }, preferredAt: booking.preferredAt, status: 'CONFIRMED', assignedAdmin: { is: { user: { memberships: { some: { companyId: context!.companyId, status: 'ACTIVE' } } } } } } });
      if (conflict) throw new BadRequestException('That consultation time is already confirmed');
    }
    await this.prisma.consultationBooking.findFirstOrThrow({ where: { id, assignedAdmin: { is: { user: { memberships: { some: { companyId: context!.companyId, status: 'ACTIVE' } } } } } } });
    return this.prisma.consultationBooking.update({ where: { id }, data: { status } });
  }
  @Patch(':id/reschedule') @UseGuards(AuthGuard) async reschedule(@Param('id') id: string, @Body('preferredAt') value: string, @CurrentUser() user: any) {
    const context = await this.authorization?.requirePermission(user.id, 'bookings.update');
    if (!value || new Date(value) <= new Date()) throw new BadRequestException('A future preferredAt is required');
    const preferredAt = new Date(value);
    return this.prisma.$transaction(async tx => { const scoped = await tx.consultationBooking.findFirst({ where: { id, assignedAdmin: { is: { user: { memberships: { some: { companyId: context!.companyId, status: 'ACTIVE' } } } } } } }); if (!scoped) throw new BadRequestException('Booking not found'); const conflict = await tx.consultationBooking.findFirst({ where: { id: { not: id }, preferredAt, status: 'CONFIRMED', assignedAdmin: { is: { user: { memberships: { some: { companyId: context!.companyId, status: 'ACTIVE' } } } } } } }); if (conflict) throw new BadRequestException('That consultation time is already confirmed'); return tx.consultationBooking.update({ where: { id }, data: { preferredAt, status: 'RESCHEDULED' } }); }, { isolationLevel: 'Serializable' });
  }
  @Patch(':id') @UseGuards(AuthGuard) async update(@Param('id') id: string, @Body() dto: BookingAdminUpdateDto, @CurrentUser() user: any) { const context = await this.authorization?.requirePermission(user.id, 'bookings.update'); await this.prisma.consultationBooking.findFirstOrThrow({ where: { id, assignedAdmin: { is: { user: { memberships: { some: { companyId: context!.companyId, status: 'ACTIVE' } } } } } }, select: { id: true } }); if (dto.assignedAdminId) await this.prisma.admin.findFirstOrThrow({ where: { id: dto.assignedAdminId, user: { is: { memberships: { some: { companyId: context!.companyId, status: 'ACTIVE' } } } } }, select: { id: true } }); return this.prisma.consultationBooking.update({ where: { id }, data: { assignedAdminId: dto.assignedAdminId, internalNotes: dto.internalNotes }, select: { id: true, assignedAdminId: true, status: true, preferredAt: true, assignedAdmin: { select: { id: true, displayName: true } } } }); }
}
