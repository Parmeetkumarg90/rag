import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';
import { DocumentChunk } from '../../domain/document/document-chunk.entity';
import { KnowledgeEdge } from '../../domain/document/knowledge-edge.entity';
import { KnowledgeNode } from '../../domain/document/knowledge-node.entity';
import { SemanticCache } from '../../domain/document/semantic-cache.entity';
import { AgentWorkflowProcessor } from '../../infrastructure/processors/agent-workflow.processor';
import { GeminiProcessor } from '../../infrastructure/processors/gemini.processor';
import { GraphProcessor } from '../../infrastructure/processors/graph.processor';
import { AskController } from './ask.controller';
import { AskService } from './ask.service';

@Module({
  imports: [
    MikroOrmModule.forFeature([
      DocumentChunk,
      KnowledgeNode,
      KnowledgeEdge,
      SemanticCache,
    ]),
  ],
  controllers: [AskController],
  providers: [
    AskService,
    AgentWorkflowProcessor,
    GeminiProcessor,
    GraphProcessor,
  ],
  exports: [AskService],
})
export class AskModule {}
