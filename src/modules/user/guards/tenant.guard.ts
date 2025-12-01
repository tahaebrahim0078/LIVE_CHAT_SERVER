import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export const SKIP_TENANT_CHECK = 'skipTenantCheck';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Check if tenant check should be skipped
    const skipTenantCheck = this.reflector.getAllAndOverride<boolean>(
      SKIP_TENANT_CHECK,
      [context.getHandler(), context.getClass()],
    );

    if (skipTenantCheck) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const business = request.business;

    // Strict enforcement: user must be authenticated
    if (!user) {
      throw new UnauthorizedException('User not authenticated');
    }

    // Strict enforcement: user must have businessId
    if (!user.businessId) {
      throw new ForbiddenException('User business ID not found');
    }

    // Check resource businessId from various sources
    const resourceBusinessId =
      request.params.businessId ||
      request.query.businessId ||
      request.body?.businessId;

    // Strict enforcement: if resource has businessId, it must match user's businessId
    // Allow query parameter if it matches user's businessId (for convenience)
    if (resourceBusinessId && resourceBusinessId !== user.businessId) {
      throw new ForbiddenException(
        'Access denied: business ID mismatch',
      );
    }

    // Strict enforcement: if business is attached to request, verify it matches
    if (business && business._id.toString() !== user.businessId) {
      throw new ForbiddenException(
        'Access denied: business mismatch',
      );
    }

    // Additional check: verify conversation/customer belongs to business if attached
    const conversationId = request.params.id || request.params.conversationId;
    if (conversationId && request.conversation) {
      const conversationBusinessId = request.conversation.businessId?.toString();
      if (conversationBusinessId && conversationBusinessId !== user.businessId) {
        throw new ForbiddenException(
          'Access denied: conversation does not belong to your business',
        );
      }
    }

    // Additional check: verify customer belongs to business if attached
    if (request.customer) {
      const customerBusinessId = request.customer.businessId?.toString();
      if (customerBusinessId && customerBusinessId !== user.businessId) {
        throw new ForbiddenException(
          'Access denied: customer does not belong to your business',
        );
      }
    }

    return true;
  }
}

