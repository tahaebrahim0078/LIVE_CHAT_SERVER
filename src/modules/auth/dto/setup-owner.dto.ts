import { IsString, IsEmail, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SetupOwnerDto {
  @ApiProperty({ description: 'Business name', example: 'My Business' })
  @IsString()
  businessName: string;

  @ApiProperty({ description: 'Owner full name', example: 'John Doe' })
  @IsString()
  ownerName: string;

  @ApiProperty({
    description: 'Owner email address',
    example: 'owner@example.com',
  })
  @IsEmail()
  ownerEmail: string;

  @ApiProperty({ description: 'Owner password', example: 'password123' })
  @IsString()
  ownerPassword: string;

  @ApiPropertyOptional({
    description: 'Business website',
    example: 'https://example.com',
  })
  @IsOptional()
  @IsString()
  businessWebsite?: string;
}

