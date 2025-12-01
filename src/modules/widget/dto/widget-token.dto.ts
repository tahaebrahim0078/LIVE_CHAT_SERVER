import { IsString, IsOptional, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WidgetTokenDto {
  @ApiProperty({ description: 'Business public key', example: 'pub_key_123' })
  @IsString()
  businessPublicKey: string;

  @ApiPropertyOptional({ description: 'Additional payload for token generation', example: { externalId: 'ext_123' } })
  @IsOptional()
  @IsObject()
  payload?: Record<string, any>;
}

