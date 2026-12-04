import { Body, Controller, Post } from '@nestjs/common';
import { IsArray, IsIn, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { AiService } from './ai.service';

class PublicAssistantMessage {
  @IsIn(['user', 'assistant']) role!: 'user' | 'assistant';
  @IsString() @MinLength(1) @MaxLength(4000) content!: string;
}

class PublicAssistantMessageDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PublicAssistantMessage)
  messages!: PublicAssistantMessage[];
}

/** Stateless, public assistant. It has no access to or relation with internal chat sessions. */
@Controller('public-assistant')
export class PublicAssistantController {
  constructor(private ai: AiService) {}

  @Post('messages') message(@Body() dto: PublicAssistantMessageDto) {
    return this.ai.respondPublic(dto.messages);
  }
}
