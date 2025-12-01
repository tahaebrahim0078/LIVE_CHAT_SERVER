import { Injectable, NestMiddleware, NotFoundException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { BusinessService } from '../business.service';

interface RequestWithUser extends Request {
  user?: {
    userId: string;
    email: string;
    role: string;
    businessId: string;
  };
}

@Injectable()
export class AttachBusinessMiddleware implements NestMiddleware {
  constructor(private businessService: BusinessService) {}

  async use(req: RequestWithUser, res: Response, next: NextFunction) {
    let businessId: string | undefined;

    // Try to get businessId from JWT payload (user object)
    if (req.user?.businessId) {
      businessId = req.user.businessId;
    }

    // Try to get businessId from widgetPublicKey query param or header
    const widgetPublicKey =
      req.query.widgetPublicKey ||
      req.headers['x-widget-public-key'] ||
      req.body?.businessPublicKey;

    if (widgetPublicKey) {
      try {
        const business = await this.businessService.findByPublicKey(
          widgetPublicKey as string,
        );
        businessId = business._id.toString();
      } catch (error) {
        throw new NotFoundException(
          'Business not found for provided public key',
        );
      }
    }

    if (businessId) {
      try {
        const business =
          await this.businessService.findBusinessById(businessId);
        req['business'] = business;
      } catch (error) {
        throw new NotFoundException('Business not found');
      }
    }

    next();
  }
}
