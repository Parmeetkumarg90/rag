import { Logger } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GeminiProcessor } from '../../../../shared/infrastructure/processors/gemini.processor';
import { AgentWorkflowProcessor } from '../../../infrastructure/processors/agent-workflow.processor';
import { SemanticCacheRepository } from '../../../infrastructure/repository/semantic-cache-repository/semantic-cache.repository';
import { QueryAgentQuery } from './query-agent.query';

export interface QueryAgentResult {
  answer: string;
  steps: string[];
}

@QueryHandler(QueryAgentQuery)
export class QueryAgentHandler
  implements IQueryHandler<QueryAgentQuery, QueryAgentResult>
{
  private readonly logger = new Logger(QueryAgentHandler.name);

  constructor(
    private readonly workflowProcessor: AgentWorkflowProcessor,
    private readonly geminiProcessor: GeminiProcessor,
    private readonly semanticCacheRepository: SemanticCacheRepository,
  ) {}

  async execute(queryObj: QueryAgentQuery): Promise<QueryAgentResult> {
    const cleanQuery = queryObj.query.trim();

    this.logger.log(
      `Embedding query for semantic cache check: "${cleanQuery}"`,
    );
    const embedding = await this.geminiProcessor.generateEmbedding(cleanQuery);

    const cachedItem = await this.semanticCacheRepository.findSimilarQuery(
      embedding,
      0.05,
    );

    if (cachedItem) {
      this.logger.log(
        `Semantic cache HIT for query: "${cleanQuery}" (UUID: ${cachedItem.uuid})`,
      );
      return {
        answer: cachedItem.answer,
        steps: [...cachedItem.steps, 'semantic_cache_hit'],
      };
    }

    this.logger.log('Semantic cache MISS. Running multi-agent graph...');
    const response = await this.workflowProcessor.run(cleanQuery);

    try {
      await this.semanticCacheRepository.create({
        query: cleanQuery,
        embedding,
        answer: response.answer,
        steps: response.steps,
      });
      this.logger.log('Saved query response to semantic cache.');
    } catch (err) {
      this.logger.error('Failed to save to semantic cache:', err);
    }

    return response;
  }
}

