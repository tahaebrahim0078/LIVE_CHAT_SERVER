import { Controller, Post, UseGuards, Request, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { AuthService } from './auth.service';
import { SetupOwnerDto } from './dto/setup-owner.dto';

class LoginDto {
  email: string;
  password: string;
}

class LoginResponseDto {
  access_token: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @UseGuards(LocalAuthGuard)
  @Post('login')
  @ApiOperation({ summary: 'User login' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        email: { type: 'string', example: 'user@example.com' },
        password: { type: 'string', example: 'password123' },
      },
      required: ['email', 'password'],
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Login successful',
    schema: {
      type: 'object',
      properties: {
        access_token: {
          type: 'string',
          example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(@Request() req) {
    return this.authService.login(req.user);
  }

  @Post('setup-owner')
  @ApiOperation({
    summary: 'Setup initial owner and business (Development/Testing only)',
    description:
      'Creates a new business and owner user. Use this endpoint to set up your first owner for testing.',
  })
  @ApiBody({ type: SetupOwnerDto })
  @ApiResponse({
    status: 201,
    description: 'Owner and business created successfully',
    schema: {
      type: 'object',
      properties: {
        business: {
          type: 'object',
          properties: {
            id: { type: 'string', example: '507f1f77bcf86cd799439011' },
            name: { type: 'string', example: 'My Business' },
            publicKey: { type: 'string', example: 'pub_key_123' },
            website: { type: 'string', example: 'https://example.com' },
          },
        },
        owner: {
          type: 'object',
          properties: {
            id: { type: 'string', example: '507f1f77bcf86cd799439012' },
            name: { type: 'string', example: 'John Doe' },
            email: { type: 'string', example: 'owner@example.com' },
            role: { type: 'string', example: 'owner' },
          },
        },
        access_token: {
          type: 'string',
          example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        },
      },
    },
  })
  @ApiResponse({ status: 409, description: 'Business or email already exists' })
  async setupOwner(@Body() dto: SetupOwnerDto) {
    return this.authService.setupOwner(dto);
  }
}
