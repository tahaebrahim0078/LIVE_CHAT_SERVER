import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Request,
  UseGuards,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { CustomerService } from './customer.service';
import { BusinessService } from '../business/business.service';
import { ConversationService } from '../conversation/conversation.service';
import { AssignmentService } from '../assignment/assignment.service';
import { WidgetInitDto } from '../../shared/dto/widget-init.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { Agent } from '../auth/decorators/agent.decorator';
import { Admin } from '../auth/decorators/admin.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../user/guards/tenant.guard';

@ApiTags('Customers')
@Controller()
export class CustomerController {
  constructor(
    private customerService: CustomerService,
    private businessService: BusinessService,
    private conversationService: ConversationService,
    @Inject(forwardRef(() => AssignmentService))
    private assignmentService: AssignmentService,
  ) {}

  @Post('widget/init')
  @ApiOperation({ summary: 'Initialize widget - create/update customer and conversation (auto-assigns agent)' })
  @ApiResponse({
    status: 201,
    description: 'Widget initialized successfully',
    schema: {
      type: 'object',
      properties: {
        customer: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            externalId: { type: 'string' },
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
  @ApiResponse({ status: 404, description: 'Business not found' })
  async init(@Body() dto: WidgetInitDto) {
    const business = await this.businessService.findByPublicKey(
      dto.businessPublicKey,
    );

    const customer = await this.customerService.upsertCustomer(
      business._id,
      dto,
    );

    const conversation =
      await this.conversationService.findOrCreateActiveConversation(
        business._id,
        customer._id,
      );

    // Auto-assign conversation to available agent
    try {
      await this.assignmentService.assignConversation(
        conversation._id.toString(),
        business._id.toString(),
      );
    } catch (error) {
      // If no agents available, conversation remains unassigned
      // This is acceptable - assignment can happen later
    }

    return {
      customer: {
        id: customer._id.toString(),
        externalId: customer.externalId,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        avatar: customer.avatar,
      },
      conversationId: conversation._id.toString(),
    };
  }

  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get('customers/:id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get customer by ID (Agent/Admin only)' })
  @ApiParam({ name: 'id', description: 'Customer ID' })
  @ApiResponse({ status: 200, description: 'Customer details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Tenant isolation violation' })
  @ApiResponse({ status: 404, description: 'Customer not found' })
  async getCustomer(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    const customer = await this.customerService.ensureCustomerBelongsToBusiness(
      id,
      businessId,
    );
    return customer;
  }

  @Admin()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Patch('customers/:id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update customer information (Admin/Owner only)' })
  @ApiParam({ name: 'id', description: 'Customer ID' })
  @ApiResponse({ status: 200, description: 'Customer updated successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin/Owner role required' })
  @ApiResponse({ status: 404, description: 'Customer not found' })
  async updateCustomer(
    @Param('id') id: string,
    @Body() dto: UpdateCustomerDto,
    @Request() req,
  ) {
    const businessId = req.user.businessId;
    await this.customerService.ensureCustomerBelongsToBusiness(id, businessId);

    const customer = await this.customerService.updateCustomer(id, dto);
    return customer;
  }
}
