import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable, Logger } from '@nestjs/common';
import { SemanticCache } from '../../domain/document/semantic-cache.entity';
import { SemanticCacheRepository } from '../../domain/document/semantic-cache.repository';
import { AgentWorkflowProcessor } from '../../infrastructure/processors/agent-workflow.processor';
import { GeminiProcessor } from '../../infrastructure/processors/gemini.processor';

@Injectable()
export class AskService {
  private readonly logger = new Logger(AskService.name);

  constructor(
    private readonly workflowProcessor: AgentWorkflowProcessor,
    private readonly geminiProcessor: GeminiProcessor,
    @InjectRepository(SemanticCache)
    private readonly semanticCacheRepository: SemanticCacheRepository,
  ) {}

  /**
   * Performs semantic caching checks, falling back to graph execution if not cached
   */
  async askQuery(query: string): Promise<{ answer: string; steps: string[] }> {
    const cleanQuery = query.trim();

    // 1. Generate embedding for query
    this.logger.log(
      `Embedding query for semantic cache check: "${cleanQuery}"`,
    );
    const embedding = await this.geminiProcessor.generateEmbedding(cleanQuery);

    // 2. Lookup closest query in cache (threshold distance < 0.05)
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

    this.logger.log(`Semantic cache MISS. Running multi-agent graph...`);

    // 3. Run Workflow Graph if miss
    const response = await this.workflowProcessor.run(cleanQuery);

    // 4. Save results to Cache
    try {
      const em = this.semanticCacheRepository.getEntityManager();
      const newCache = this.semanticCacheRepository.create({
        query: cleanQuery,
        embedding,
        answer: response.answer,
        steps: response.steps,
      });
      em.persist(newCache);
      await em.flush();
      this.logger.log(`Saved query response to semantic cache.`);
    } catch (err) {
      this.logger.error('Failed to save to semantic cache:', err);
    }

    return response;
  }
}
