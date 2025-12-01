import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import sanitizeHtml from 'sanitize-html';

@Injectable()
export class SanitizeMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    // Sanitize request body
    if (req.body && typeof req.body === 'object') {
      req.body = this.sanitizeObject(req.body);
    }

    // Note: req.query is a getter-only property in Express, so we sanitize it in-place
    // by modifying individual properties if needed
    if (req.query && typeof req.query === 'object') {
      for (const key in req.query) {
        if (Object.prototype.hasOwnProperty.call(req.query, key)) {
          const value = req.query[key];
          if (typeof value === 'string') {
            // Sanitize string values in query parameters
            (req.query as any)[key] = sanitizeHtml(value, {
              allowedTags: [],
              allowedAttributes: {},
            });
          } else if (Array.isArray(value)) {
            // Sanitize array values
            (req.query as any)[key] = value.map((item) =>
              typeof item === 'string'
                ? sanitizeHtml(item, {
                    allowedTags: [],
                    allowedAttributes: {},
                  })
                : item,
            );
          }
        }
      }
    }

    next();
  }

  private sanitizeObject(obj: any): any {
    if (Array.isArray(obj)) {
      return obj.map((item) => this.sanitizeObject(item));
    }

    if (obj !== null && typeof obj === 'object') {
      const sanitized: any = {};
      for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
          const value = obj[key];
          if (typeof value === 'string') {
            // Sanitize HTML and remove potentially dangerous content
            sanitized[key] = sanitizeHtml(value, {
              allowedTags: [],
              allowedAttributes: {},
            });
          } else {
            sanitized[key] = this.sanitizeObject(value);
          }
        }
      }
      return sanitized;
    }

    return obj;
  }
}

