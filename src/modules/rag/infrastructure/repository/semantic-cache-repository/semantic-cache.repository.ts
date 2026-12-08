import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/postgresql';
import { SemanticCache } from '../../../domain/document/semantic-cache.entity';
import { formatPgVector } from '../../../../shared/infrastructure/helpers/vector-formatter.helper';

@Injectable()
export class SemanticCacheRepository {
  constructor(private readonly em: EntityManager) {}

  async findSimilarQuery(
    embedding: number[],
    threshold = 0.05,
  ): Promise<SemanticCache | null> {
    const rawEmbedding = formatPgVector(embedding);

    const result = await this.em.execute<any[]>(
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

  async create(data: {
    query: string;
    embedding: number[];
    answer: string;
    steps: string[];
  }): Promise<SemanticCache> {
    const entity = this.em.create(SemanticCache, data);
    await this.em.persist(entity).flush();
    return entity;
  }
}

