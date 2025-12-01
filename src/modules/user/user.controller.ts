import { Controller, Post, Get, Patch, Delete, Body, Param, Query, Request, UseGuards, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery, ApiParam, ApiBody } from '@nestjs/swagger';
import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Admin } from '../auth/decorators/admin.decorator';
import { Owner } from '../auth/decorators/owner.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from './guards/tenant.guard';
import { UserRole } from '../../shared/types';

@ApiTags('Users')
@Controller('users')
export class UserController {
  constructor(private userService: UserService) {}

  @Admin()
  @Post()
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new user (Admin/Owner only)' })
  @ApiResponse({ status: 201, description: 'User created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin/Owner role required' })
  @ApiResponse({ status: 409, description: 'Conflict - Email already exists' })
  async create(@Body() dto: CreateUserDto, @Request() req) {
    const businessId = req.user.businessId;
    const user = await this.userService.create(businessId, dto);
    const { passwordHash, ...result } = user.toObject();
    return result;
  }

  @Admin()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get('agents')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get all agents for a business (Admin/Owner only)' })
  @ApiQuery({ name: 'businessId', required: false, description: 'Business ID (defaults to user businessId)' })
  @ApiResponse({ status: 200, description: 'List of agents' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin/Owner role required' })
  async getAgents(@Query('businessId') businessId: string | undefined, @Request() req) {
    // Always use user's businessId for security
    const targetBusinessId = req.user.businessId;
    const agents = await this.userService.findAgentsByBusiness(targetBusinessId);
    return agents;
  }

  @Admin()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get('agents/:id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get agent by ID (Admin/Owner only)' })
  @ApiParam({ name: 'id', description: 'Agent ID' })
  @ApiResponse({ status: 200, description: 'Agent details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin/Owner role required' })
  @ApiResponse({ status: 404, description: 'Agent not found' })
  async getAgent(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    const agent = await this.userService.ensureUserBelongsToBusiness(id, businessId);
    if (agent.role !== UserRole.AGENT) {
      throw new BadRequestException('User is not an agent');
    }
    return agent;
  }

  @Admin()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Patch('agents/:id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update agent (Admin/Owner only)' })
  @ApiParam({ name: 'id', description: 'Agent ID' })
  @ApiBody({ type: UpdateUserDto })
  @ApiResponse({ status: 200, description: 'Agent updated successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin/Owner role required' })
  @ApiResponse({ status: 404, description: 'Agent not found' })
  @ApiResponse({ status: 409, description: 'Conflict - Email already exists' })
  async updateAgent(@Param('id') id: string, @Body() dto: UpdateUserDto, @Request() req) {
    const businessId = req.user.businessId;
    const agent = await this.userService.ensureUserBelongsToBusiness(id, businessId);
    if (agent.role !== UserRole.AGENT) {
      throw new BadRequestException('User is not an agent');
    }
    return this.userService.updateUser(id, businessId, dto);
  }

  @Admin()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Delete('agents/:id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Delete agent (Admin/Owner only)' })
  @ApiParam({ name: 'id', description: 'Agent ID' })
  @ApiResponse({ status: 200, description: 'Agent deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin/Owner role required' })
  @ApiResponse({ status: 404, description: 'Agent not found' })
  async deleteAgent(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    await this.userService.deleteUser(id, businessId, req.user.role);
    return { success: true, message: 'Agent deleted successfully' };
  }

  @Owner()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get('admins')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get all admins for a business (Owner only)' })
  @ApiQuery({ name: 'businessId', required: false, description: 'Business ID (defaults to user businessId)' })
  @ApiResponse({ status: 200, description: 'List of admins' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required' })
  async getAdmins(@Query('businessId') businessId: string | undefined, @Request() req) {
    // Always use user's businessId for security
    const targetBusinessId = req.user.businessId;
    const admins = await this.userService.findAdminsByBusiness(targetBusinessId);
    return admins;
  }

  @Owner()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get('admins/:id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get admin by ID (Owner only)' })
  @ApiParam({ name: 'id', description: 'Admin ID' })
  @ApiResponse({ status: 200, description: 'Admin details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required' })
  @ApiResponse({ status: 404, description: 'Admin not found' })
  async getAdmin(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    const admin = await this.userService.ensureUserBelongsToBusiness(id, businessId);
    if (admin.role !== UserRole.ADMIN) {
      throw new BadRequestException('User is not an admin');
    }
    return admin;
  }

  @Owner()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Post('admins')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new admin (Owner only)' })
  @ApiBody({ type: CreateAdminDto })
  @ApiResponse({ status: 201, description: 'Admin created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required' })
  @ApiResponse({ status: 409, description: 'Conflict - Email already exists' })
  async createAdmin(@Body() dto: CreateAdminDto, @Request() req) {
    const businessId = req.user.businessId;
    // Convert to CreateUserDto with ADMIN role
    const createUserDto: CreateUserDto = {
      ...dto,
      role: UserRole.ADMIN,
    };
    const user = await this.userService.create(businessId, createUserDto);
    const { passwordHash, ...result } = user.toObject();
    return result;
  }

  @Owner()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Patch('admins/:id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update admin (Owner only)' })
  @ApiParam({ name: 'id', description: 'Admin ID' })
  @ApiBody({ type: UpdateUserDto })
  @ApiResponse({ status: 200, description: 'Admin updated successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required' })
  @ApiResponse({ status: 404, description: 'Admin not found' })
  @ApiResponse({ status: 409, description: 'Conflict - Email already exists' })
  async updateAdmin(@Param('id') id: string, @Body() dto: UpdateUserDto, @Request() req) {
    const businessId = req.user.businessId;
    const admin = await this.userService.ensureUserBelongsToBusiness(id, businessId);
    if (admin.role !== UserRole.ADMIN) {
      throw new BadRequestException('User is not an admin');
    }
    return this.userService.updateUser(id, businessId, dto);
  }

  @Owner()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Delete('admins/:id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Delete admin (Owner only)' })
  @ApiParam({ name: 'id', description: 'Admin ID' })
  @ApiResponse({ status: 200, description: 'Admin deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required' })
  @ApiResponse({ status: 404, description: 'Admin not found' })
  async deleteAdmin(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    await this.userService.deleteUser(id, businessId, req.user.role);
    return { success: true, message: 'Admin deleted successfully' };
  }
}

