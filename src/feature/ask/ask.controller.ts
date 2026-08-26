import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { AskService } from './ask.service';

@Controller('rag')
export class AskController {
  constructor(private readonly askService: AskService) {}

  @Post('agent/query')
  @HttpCode(HttpStatus.OK)
  async agentQuery(@Body() body: { query: string }) {
    if (!body.query) {
      throw new BadRequestException('Query string is required.');
    }
    return this.askService.askQuery(body.query);
  }
}
