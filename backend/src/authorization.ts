import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthorizationService } from './authorization.service';

export const REQUIRED_PERMISSIONS = 'required_permissions';
export const RequirePermissions = (...permissions: string[]) => SetMetadata(REQUIRED_PERMISSIONS, permissions);

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private reflector: Reflector, private authorization: AuthorizationService) {}

  async canActivate(context: ExecutionContext) {
    const permissions = this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS, [context.getHandler(), context.getClass()]) ?? [];
    if (!permissions.length) return true;
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) throw new ForbiddenException('Authentication required');
    const requestedCompanyId = request.headers['x-company-id'] as string | undefined;
    const authorization = await this.authorization.getContext(user.id, requestedCompanyId);
    if (!authorization || !permissions.every(permission => authorization.permissions.has(permission))) {
      throw new ForbiddenException('Insufficient permissions');
    }
    request.authorization = authorization;
    return true;
  }
}
