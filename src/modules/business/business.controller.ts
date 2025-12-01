import { Controller, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { BusinessService } from './business.service';
import { Owner } from '../auth/decorators/owner.decorator';
import { CreateBusinessDto } from './dto/create-business.dto';

@ApiTags('Business')
@Controller('business')
export class BusinessController {
  constructor(private businessService: BusinessService) {}

  @Owner()
  @Post()
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new business (Owner only)' })
  @ApiResponse({ status: 201, description: 'Business created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Owner role required' })
  async create(@Body() dto: CreateBusinessDto) {
    const business = await this.businessService.create(dto);
    return business;
  }
}
