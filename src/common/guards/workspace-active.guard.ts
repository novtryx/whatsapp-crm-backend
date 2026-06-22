import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

// Routes allowed even when workspace is not yet active
const ONBOARDING_PATHS = [
  '/api/v1/workspace',
  '/api/v1/workspace/onboarding-status',
];

@Injectable()
export class WorkspaceActiveGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) return true;

    // Allow onboarding routes through regardless of workspace status
    const path = request.path as string;
    const isOnboardingRoute = ONBOARDING_PATHS.some(
      (p) => path === p || path.startsWith(p),
    );

    if (isOnboardingRoute) return true;

    // User has no workspace yet — only allow onboarding routes
    if (!user.workspaceId) {
      throw new ForbiddenException(
        'Please complete workspace setup before continuing.',
      );
    }

    const { workspaceActive, subscriptionStatus } = user;

    if (!workspaceActive) {
      throw new ForbiddenException(
        'Workspace is inactive. Please complete billing setup.',
      );
    }

    if (subscriptionStatus === 'cancelled') {
      throw new ForbiddenException(
        'Subscription cancelled. Please renew to continue.',
      );
    }

    if (subscriptionStatus === 'past_due' && request.method !== 'GET') {
      throw new ForbiddenException(
        'Account payment is past due. Read-only access is active.',
      );
    }

    return true;
  }
}