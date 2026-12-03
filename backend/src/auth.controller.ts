import { Body, Controller, Post, Req, UseGuards, UnauthorizedException, ConflictException, Optional, Get } from '@nestjs/common';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from './prisma.service';
import { AuthGuard, CurrentUser } from './auth';
import { createHash, randomBytes } from 'crypto';
import { AuthorizationService } from './authorization.service';

class RegisterDto { @IsEmail() email!: string; @IsString() @MinLength(10) password!: string; @IsString() @MinLength(2) name!: string; @IsOptional() @IsString() phone?: string; }
class LoginDto { @IsEmail() email!: string; @IsString() @MinLength(1) password!: string; @IsOptional() @IsString() companyId?: string; }
class BootstrapOwnerDto { @IsString() companyId!: string; }

@Controller('auth')
export class AuthController {
  constructor(private prisma: PrismaService, private jwt: JwtService, private config: ConfigService, @Optional() private authorization?: AuthorizationService) {}
  @Post('register') async register(@Body() dto: RegisterDto) {
    const passwordHash = await bcrypt.hash(dto.password, 12);
    try { const user = await this.prisma.user.create({ data: { email: dto.email.toLowerCase(), passwordHash, profile: { create: { name: dto.name, phone: dto.phone } } } }); return this.issue(user.id, user.email, user.role); } catch (error: any) { if (error?.code === 'P2002') throw new ConflictException('An account with this email already exists'); throw error; }
  }
  @Post('login') async login(@Body() dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) throw new UnauthorizedException('Invalid credentials');
    if (dto.companyId && this.authorization) await this.authorization.requireContext(user.id, dto.companyId);
    return this.issue(user.id, user.email, user.role, dto.companyId);
  }
  @Post('refresh') async refresh(@Body('refreshToken') refreshToken: string) {
    if (!refreshToken) throw new UnauthorizedException('Refresh token required');
    let payload: { sub: string; sid: string; type?: string; companyId?: string };
    try { payload = await this.jwt.verifyAsync(refreshToken, { secret: this.config.getOrThrow('JWT_REFRESH_SECRET') }); }
    catch { throw new UnauthorizedException('Invalid refresh token'); }
    const session = await this.prisma.session.findFirst({ where: { id: payload.sid, userId: payload.sub, revokedAt: null, refreshExpiresAt: { gt: new Date() }, refreshTokenHash: this.hash(refreshToken) }, include: { user: true } });
    if (!session) throw new UnauthorizedException('Refresh session expired');
    await this.prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    return this.issue(session.user.id, session.user.email, session.user.role, payload.companyId);
  }
  @UseGuards(AuthGuard)
  @Post('logout') async logout(@Req() req: any) { await this.prisma.session.update({ where: { id: req.sessionId }, data: { revokedAt: new Date() } }); return { loggedOut: true }; }
  @UseGuards(AuthGuard)
  @Post('me') async me(@CurrentUser() user: any, @Body('companyId') companyId?: string) {
    const { passwordHash, ...safe } = user;
    const contexts = this.authorization ? await this.authorization.getContexts(user.id) : [];
    const active = this.authorization && contexts.length ? await this.authorization.getContext(user.id, companyId) : null;
    return { ...safe, memberships: contexts.map(context => ({ companyId: context.companyId, membershipId: context.membershipId, roles: [...context.roleKeys], permissions: [...context.permissions] })), activeCompanyId: active?.companyId || null };
  }
  @UseGuards(AuthGuard)
  @Post('bootstrap-owner/dry-run') async bootstrapOwnerDryRun(@Req() req: any, @CurrentUser() user: any, @Body() dto: BootstrapOwnerDto) {
    return this.authorization?.bootstrapOwner(req.headers['x-owner-bootstrap-token'], user.id, dto.companyId, true);
  }
  @UseGuards(AuthGuard)
  @Post('bootstrap-owner') async bootstrapOwner(@Req() req: any, @CurrentUser() user: any, @Body() dto: BootstrapOwnerDto) {
    return this.authorization?.bootstrapOwner(req.headers['x-owner-bootstrap-token'], user.id, dto.companyId, false);
  }
  private hash(value: string) { return createHash('sha256').update(value).digest('hex'); }
  private async issue(id: string, email: string, role: string, companyId?: string) {
    const refreshToken = randomBytes(48).toString('base64url');
    const session = await this.prisma.session.create({ data: { userId: id, tokenHash: 'pending', refreshTokenHash: this.hash(refreshToken), expiresAt: new Date(Date.now() + 15 * 60 * 1000), refreshExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) } });
    const accessToken = await this.jwt.signAsync({ sub: id, email, role, sid: session.id, ...(companyId ? { companyId } : {}) });
    await this.prisma.session.update({ where: { id: session.id }, data: { tokenHash: this.hash(accessToken) } });
    const signedRefresh = await this.jwt.signAsync({ sub: id, sid: session.id, type: 'refresh', ...(companyId ? { companyId } : {}) }, { secret: this.config.getOrThrow('JWT_REFRESH_SECRET'), expiresIn: '7d' });
    await this.prisma.session.update({ where: { id: session.id }, data: { refreshTokenHash: this.hash(signedRefresh) } });
    const contexts = this.authorization ? await this.authorization.getContexts(id) : [];
    const authorization = contexts.length === 1 ? contexts[0] : null;
    const dashboardRole = authorization?.roleKeys.has('ADMIN') ? 'ADMIN' : authorization?.roleKeys.has('OWNER') ? 'OWNER' : authorization?.roleKeys.has('MANAGER') ? 'MANAGER' : authorization?.roleKeys.has('VENDOR') ? 'VENDOR' : authorization?.roleKeys.has('SITE_ENGINEER') ? 'SITE_ENGINEER' : authorization?.roleKeys.has('DESIGNER') ? 'DESIGNER' : authorization?.roleKeys.has('CLIENT') ? 'CLIENT' : contexts.length ? null : role;
    return { accessToken, refreshToken: signedRefresh, expiresIn: 900, role, dashboardRole, memberships: contexts.map(context => ({ companyId: context.companyId, membershipId: context.membershipId, roles: [...context.roleKeys], permissions: [...context.permissions] })), permissions: authorization ? [...authorization.permissions] : [] };
  }
}
