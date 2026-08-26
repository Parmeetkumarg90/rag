import { EntityRepository } from '@mikro-orm/postgresql';
import { formatPgVector } from '../../infrastructure/helpers/vector-formatter.helper';
import { SemanticCache } from './semantic-cache.entity';

export class SemanticCacheRepository extends EntityRepository<SemanticCache> {
  /**
   * Performs semantic vector similarity search against cached user queries
   */
  async findSimilarQuery(
    embedding: number[],
    threshold = 0.05,
  ): Promise<SemanticCache | null> {
    const rawEmbedding = formatPgVector(embedding);

    // Fetch nearest query within distance threshold using <=> cosine distance operator
    const result = await this.getEntityManager().execute<any[]>(
      `SELECT * FROM "rag_schema"."semantic_cache"
       WHERE (embedding <=> ?::vector) < ?
       ORDER BY embedding <=> ?::vector
       LIMIT 1`,
      [rawEmbedding, threshold, rawEmbedding],
    );

    if (result.length === 0) return null;

    const row = result[0];
    const cache = new SemanticCache();
    cache.id = Number(row.id);
    cache.uuid = row.uuid;
    cache.query = row.query;
    cache.answer = row.answer;
    cache.steps = Array.isArray(row.steps)
      ? row.steps
      : JSON.parse(row.steps || '[]');
    return cache;
  }
}
