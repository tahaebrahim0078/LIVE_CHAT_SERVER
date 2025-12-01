import {
  Controller,
  Post,
  Body,
  UnauthorizedException,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { WidgetService } from './widget.service';
import { BusinessService } from '../business/business.service';
import { CustomerService } from '../customer/customer.service';
import { ConversationService } from '../conversation/conversation.service';
import { WidgetHmacGuard } from './guards/widget-hmac.guard';
import { WidgetTokenDto } from './dto/widget-token.dto';
import { WidgetInitValidatedDto } from './dto/widget-init-validated.dto';
import { PageViewDto } from './dto/page-view.dto';
import { widgetThrottlerConfig } from '../../core/config/throttler.config';
import { v4 as uuidv4 } from 'uuid';

@ApiTags('Widget')
@Controller('widget')
export class WidgetController {
  constructor(
    private widgetService: WidgetService,
    private businessService: BusinessService,
    private customerService: CustomerService,
    private conversationService: ConversationService,
  ) {}

  /**
   * Generate HMAC token for widget
   */
  @Throttle(widgetThrottlerConfig)
  @Post('token')
  @ApiOperation({
    summary: 'Generate HMAC token for widget authentication (rate limited)',
  })
  @ApiResponse({
    status: 200,
    description: 'Token generated successfully',
    schema: {
      type: 'object',
      properties: {
        token: { type: 'string', example: 'abc123def456...' },
        businessPublicKey: { type: 'string', example: 'pub_key_123' },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid business public key',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests - Rate limit exceeded',
  })
  async generateToken(@Body() dto: WidgetTokenDto) {
    const business = await this.businessService.findByPublicKey(
      dto.businessPublicKey,
    );
    if (!business) {
      throw new UnauthorizedException('Invalid business public key');
    }

    const token = this.widgetService.generateToken(
      dto.businessPublicKey,
      dto.payload || {},
    );

    return {
      token,
      businessPublicKey: dto.businessPublicKey,
    };
  }

  /**
   * Initialize widget with signature validation
   */
  @Throttle(widgetThrottlerConfig)
  @UseGuards(WidgetHmacGuard)
  @Post('init')
  @ApiOperation({
    summary: 'Initialize widget with HMAC signature validation (rate limited)',
  })
  @ApiResponse({
    status: 200,
    description: 'Widget initialized successfully',
    schema: {
      type: 'object',
      properties: {
        customer: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            externalId: { type: 'string' },
            sessionToken: { type: 'string' },
            name: { type: 'string' },
            email: { type: 'string' },
            phone: { type: 'string' },
            avatar: { type: 'string' },
          },
        },
        conversationId: { type: 'string' },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - Invalid signature' })
  @ApiResponse({ status: 404, description: 'Business not found' })
  @ApiResponse({
    status: 429,
    description: 'Too many requests - Rate limit exceeded',
  })
  async init(@Body() dto: WidgetInitValidatedDto) {
    // Validate signature and business
    const payload = {
      externalId: dto.externalId,
      sessionToken: dto.sessionToken,
      customer: dto.customer,
    };

    await this.widgetService.validateWidgetInit(
      dto.businessPublicKey,
      dto.signature,
      payload,
    );

    // Get business
    const business = await this.businessService.findByPublicKey(
      dto.businessPublicKey,
    );

    // Resolve/attach customer via externalId or sessionToken
    let customer: any = null;
    let sessionToken = dto.sessionToken;

    // If externalId provided, find by externalId
    if (dto.externalId) {
      customer = await this.customerService.findByExternalId(
        business._id,
        dto.externalId,
      );
    }

    // If sessionToken provided and no customer found, find by sessionToken
    if (!customer && sessionToken) {
      customer = await this.customerService.findByExternalId(
        business._id,
        sessionToken,
      );
    }

    // Generate sessionToken for anonymous session if needed
    if (!customer && !dto.externalId && !sessionToken) {
      sessionToken = `session_${uuidv4()}`;
    } else if (!sessionToken && customer?.sessionToken) {
      sessionToken = customer.sessionToken;
    } else if (!sessionToken) {
      sessionToken = `session_${uuidv4()}`;
    }

    // Create or update customer
    const now = new Date();
    const customerData: any = {
      businessId: business._id,
      externalId: dto.externalId || sessionToken,
      sessionToken,
      lastSeenAt: now,
    };

    if (dto.customer) {
      if (dto.customer.name) customerData.name = dto.customer.name;
      if (dto.customer.email) customerData.email = dto.customer.email;
      if (dto.customer.phone) customerData.phone = dto.customer.phone;
      if (dto.customer.avatar) customerData.avatar = dto.customer.avatar;
      if (dto.customer.metadata) customerData.metadata = dto.customer.metadata;
    }

    customer = await this.customerService.upsertCustomerWithSession(
      business._id,
      customerData,
    );

    // Find or create active conversation
    const conversation =
      await this.conversationService.findOrCreateActiveConversation(
        business._id,
        customer._id,
      );

    return {
      customer: {
        id: customer._id.toString(),
        externalId: customer.externalId,
        sessionToken: customer.sessionToken,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        avatar: customer.avatar,
      },
      conversationId: conversation._id.toString(),
    };
  }

  /**
   * Track page view (optional)
   */
  @Throttle(widgetThrottlerConfig)
  @UseGuards(WidgetHmacGuard)
  @Post('page-view')
  @ApiOperation({ summary: 'Track page view for analytics (rate limited)' })
  @ApiResponse({
    status: 200,
    description: 'Page view tracked successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        timestamp: { type: 'string', example: '2024-01-01T00:00:00.000Z' },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - Invalid signature' })
  @ApiResponse({ status: 404, description: 'Business not found' })
  @ApiResponse({
    status: 429,
    description: 'Too many requests - Rate limit exceeded',
  })
  async trackPageView(@Body() dto: PageViewDto) {
    // Validate signature
    const payload = {
      sessionToken: dto.sessionToken,
      externalId: dto.externalId,
      url: dto.url,
      referrer: dto.referrer,
      metadata: dto.metadata,
    };

    await this.widgetService.validateWidgetInit(
      dto.businessPublicKey,
      dto.signature,
      payload,
    );

    // Get business
    const business = await this.businessService.findByPublicKey(
      dto.businessPublicKey,
    );

    // Update customer last seen if sessionToken or externalId provided
    if (dto.sessionToken || dto.externalId) {
      const identifier = dto.externalId || dto.sessionToken;
      const customer = await this.customerService.findByExternalId(
        business._id,
        identifier!,
      );

      if (customer) {
        await this.customerService.updateLastSeen(customer._id.toString());
      }
    }

    return {
      success: true,
      timestamp: new Date().toISOString(),
    };
  }
}
