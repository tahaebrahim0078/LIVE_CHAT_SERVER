import { IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateConversationDto {
  @ApiProperty({
    description: 'Customer ID',
    example: '507f1f77bcf86cd799439011',
  })
  @IsString()
  customerId: string;

  @ApiPropertyOptional({
    description: 'Assigned agent ID (optional, defaults to current user)',
    example: '507f1f77bcf86cd799439012',
  })
  @IsOptional()
  @IsString()
  ownerAgentId?: string;
}
