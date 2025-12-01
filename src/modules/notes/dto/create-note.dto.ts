import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateNoteDto {
  @ApiProperty({ description: 'Note content', example: 'Customer requested callback tomorrow' })
  @IsString()
  body: string;
}

