import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { QueryAgentController } from './query-agent.controller';
import { QueryAgentHandler } from './query-agent.handler';

@Module({
  imports: [CqrsModule],
  controllers: [QueryAgentController],
  providers: [QueryAgentHandler],
})
export class QueryAgentModule {}

