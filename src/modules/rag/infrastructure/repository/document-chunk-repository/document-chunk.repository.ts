import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/postgresql';
import { DocumentChunk } from '../../../domain/document/document-chunk.entity';
import { formatPgVector } from '../../../../shared/infrastructure/helpers/vector-formatter.helper';

@Injectable()
export class DocumentChunkRepository {
  constructor(private readonly em: EntityManager) {}

  async findNearestNeighbors(
    embedding: number[],
    limit = 5,
  ): Promise<DocumentChunk[]> {
    const rawEmbedding = formatPgVector(embedding);
    return this.em.execute<DocumentChunk[]>(
      `SELECT * FROM "rag_schema"."document_chunk"
       ORDER BY embedding <=> ?::vector
       LIMIT ?`,
      [rawEmbedding, limit],
    );
  }

  async hybridSearch(
    embedding: number[],
    textQuery: string,
    limit = 5,
  ): Promise<DocumentChunk[]> {
    const rawEmbedding = formatPgVector(embedding);
    return this.em.execute<DocumentChunk[]>(
      `WITH vector_search AS (
         SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> ?::vector) as rank
         FROM "rag_schema"."document_chunk"
         LIMIT 20
       ),
       text_search AS (
         SELECT id, ROW_NUMBER() OVER (ORDER BY ts_rank_cd(to_tsvector('english', content), plainto_tsquery('english', ?)) DESC) as rank
         FROM "rag_schema"."document_chunk"
         WHERE to_tsvector('english', content) @@ plainto_tsquery('english', ?)
         LIMIT 20
       )
       SELECT dc.*
       FROM "rag_schema"."document_chunk" dc
       JOIN (
         SELECT COALESCE(v.id, t.id) as id,
                (1.0 / (60 + COALESCE(v.rank, 100)) + 1.0 / (60 + COALESCE(t.rank, 100))) as rrf_score
         FROM vector_search v
         FULL OUTER JOIN text_search t ON v.id = t.id
         ORDER BY rrf_score DESC
         LIMIT ?
       ) ranked ON dc.id = ranked.id`,
      [rawEmbedding, textQuery, textQuery, limit],
    );
  }
}

