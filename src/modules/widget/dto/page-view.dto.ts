import { IsString, IsOptional, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PageViewDto {
  @ApiProperty({ description: 'Business public key', example: 'pub_key_123' })
  @IsString()
  businessPublicKey: string;

  @ApiProperty({ description: 'HMAC signature for validation', example: 'abc123def456...' })
  @IsString()
  signature: string;

  @ApiPropertyOptional({ description: 'Session token', example: 'session_abc123' })
  @IsOptional()
  @IsString()
  sessionToken?: string;

  @ApiPropertyOptional({ description: 'Customer external ID', example: 'ext_123' })
  @IsOptional()
  @IsString()
  externalId?: string;

  @ApiPropertyOptional({ description: 'Page URL', example: 'https://example.com/page' })
  @IsOptional()
  @IsString()
  url?: string;

  @ApiPropertyOptional({ description: 'Referrer URL', example: 'https://google.com' })
  @IsOptional()
  @IsString()
  referrer?: string;

  @ApiPropertyOptional({ description: 'Additional metadata', example: { pageTitle: 'Home' } })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}

