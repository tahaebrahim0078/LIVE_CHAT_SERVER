import { IsString, IsOptional, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBusinessDto {
  @ApiProperty({ description: 'Business name', example: 'Acme Corp' })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Public key for widget integration',
    example: 'pub_key_123',
  })
  @IsString()
  publicKey: string;

  @ApiPropertyOptional({
    description: 'Business website URL',
    example: 'https://acme.com',
  })
  @IsOptional()
  @IsString()
  website?: string;

  @ApiPropertyOptional({
    description: 'Widget configuration',
    example: { allowedOrigins: ['*'] },
  })
  @IsOptional()
  @IsObject()
  widgetConfig?: Record<string, any>;
}
