import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { QueryAgentDto } from './query-agent.dto';
import { QueryAgentResult } from './query-agent.handler';
import { QueryAgentQuery } from './query-agent.query';

@Controller('rag')
export class QueryAgentController {
  constructor(private readonly queryBus: QueryBus) {}

  @Post('agent/query')
  @HttpCode(HttpStatus.OK)
  async agentQuery(@Body() dto: QueryAgentDto): Promise<QueryAgentResult> {
    return this.queryBus.execute<QueryAgentQuery, QueryAgentResult>(
      new QueryAgentQuery(dto.query),
    );
  }
}

