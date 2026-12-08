import { Global, Module } from '@nestjs/common';
import { QueryAgentModule } from './features/documents/query-agent/query-agent.module';
import { UploadDocumentModule } from './features/documents/upload-document/upload-document.module';
import { AgentWorkflowProcessor } from './infrastructure/processors/agent-workflow.processor';
import { GraphProcessor } from './infrastructure/processors/graph.processor';
import { DocumentChunkRepository } from './infrastructure/repository/document-chunk-repository/document-chunk.repository';
import { DocumentRepository } from './infrastructure/repository/document-repository/document.repository';
import { KnowledgeEdgeRepository } from './infrastructure/repository/knowledge-edge-repository/knowledge-edge.repository';
import { KnowledgeNodeRepository } from './infrastructure/repository/knowledge-node-repository/knowledge-node.repository';
import { SemanticCacheRepository } from './infrastructure/repository/semantic-cache-repository/semantic-cache.repository';

@Global()
@Module({
  imports: [UploadDocumentModule, QueryAgentModule],
  providers: [
    DocumentRepository,
    DocumentChunkRepository,
    KnowledgeNodeRepository,
    KnowledgeEdgeRepository,
    SemanticCacheRepository,
    GraphProcessor,
    AgentWorkflowProcessor,
  ],
  exports: [
    DocumentRepository,
    DocumentChunkRepository,
    KnowledgeNodeRepository,
    KnowledgeEdgeRepository,
    SemanticCacheRepository,
    GraphProcessor,
    AgentWorkflowProcessor,
  ],
})
export class RagModule {}

