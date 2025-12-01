import { IsString, IsOptional, IsArray } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMessageDto {
  @ApiProperty({
    description: 'Message body/content',
    example: 'Hello, how can I help you?',
  })
  @IsString()
  body: string;

  @ApiPropertyOptional({
    description: 'Array of attachment URLs',
    type: [String],
    example: ['https://example.com/file.pdf'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  attachments?: string[];
}
