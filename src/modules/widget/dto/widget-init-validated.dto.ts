import { IsString, IsOptional, IsObject, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerDto {
  @ApiPropertyOptional({ description: 'Customer name', example: 'John Doe' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Customer email', example: 'john@example.com' })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional({ description: 'Customer phone', example: '+1234567890' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'Customer avatar URL', example: 'https://example.com/avatar.jpg' })
  @IsOptional()
  @IsString()
  avatar?: string;

  @ApiPropertyOptional({ description: 'Custom metadata', example: { source: 'website' } })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

export class WidgetInitValidatedDto {
  @ApiProperty({ description: 'Business public key', example: 'pub_key_123' })
  @IsString()
  businessPublicKey: string;

  @ApiProperty({ description: 'HMAC signature for validation', example: 'abc123def456...' })
  @IsString()
  signature: string;

  @ApiPropertyOptional({ description: 'Customer external ID', example: 'ext_123' })
  @IsOptional()
  @IsString()
  externalId?: string;

  @ApiPropertyOptional({ description: 'Session token for anonymous users', example: 'session_abc123' })
  @IsOptional()
  @IsString()
  sessionToken?: string;

  @ApiPropertyOptional({ description: 'Customer information', type: CustomerDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => CustomerDto)
  customer?: CustomerDto;
}

