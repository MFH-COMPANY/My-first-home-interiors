import { CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException, ForbiddenException, createParamDecorator } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from './prisma.service';
import { createHash } from 'crypto';
import { AsyncLocalStorage } from 'async_hooks';

export const authorizationRequestContext = new AsyncLocalStorage<{ companyId?: string }>();

export const Roles = (...roles: string[]) => SetMetadata('roles', roles);
export const CurrentUser = createParamDecorator((_data, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private jwt: JwtService, private prisma: PrismaService, private config: ConfigService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const token = request.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) throw new UnauthorizedException('Authentication required');
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; sid: string; companyId?: string }>(token, { secret: this.config.getOrThrow('JWT_SECRET') });
      authorizationRequestContext.enterWith({ companyId: payload.companyId });
      const session = await this.prisma.session.findFirst({ where: { id: payload.sid, userId: payload.sub, revokedAt: null, expiresAt: { gt: new Date() }, tokenHash: createHash('sha256').update(token).digest('hex') }, include: { user: true } });
      if (!session) throw new UnauthorizedException('Session expired');
      request.user = session.user;
      request.sessionId = session.id;
      request.companyId = payload.companyId;
      return true;
    } catch { throw new UnauthorizedException('Invalid authentication token'); }
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(context: ExecutionContext) {
    const roles = this.reflector.get<string[]>('roles', context.getHandler()) ?? [];
    if (!roles.length) return true;
    const user = context.switchToHttp().getRequest().user;
    if (!user || !roles.includes(user.role)) throw new ForbiddenException('Insufficient permissions');
    return true;
  }
}
