import { defineEntity, OptionalProps } from '@mikro-orm/core';
import { randomUUID } from 'crypto';
import { VectorType } from '../../infrastructure/database/types/vector.type';
import { SemanticCacheRepository } from './semantic-cache.repository';

export class SemanticCache {
  [OptionalProps]?: 'uuid' | 'created_at';

  id!: number;
  uuid: string = randomUUID();
  query!: string;
  embedding!: number[];
  answer!: string;
  steps!: string[];
  created_at: Date = new Date();
}

export const SemanticCacheSchema = defineEntity<SemanticCache>({
  name: 'semantic_cache',
  class: SemanticCache,
  schema: 'rag_schema',
  repository: () => SemanticCacheRepository,
  properties: {
    id: { type: 'bigint', primary: true, autoincrement: true },
    uuid: { type: 'uuid', unique: true },
    query: { type: 'text' },
    embedding: { type: new VectorType(), length: 1536 },
    answer: { type: 'text' },
    steps: { type: 'json' },
    created_at: { type: 'timestamptz', defaultRaw: 'now()' },
  },
});

SemanticCacheSchema.setClass(SemanticCache);
