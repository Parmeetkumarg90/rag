import { defineEntity, p, OptionalProps } from '@mikro-orm/core';
import { randomUUID } from 'crypto';
import { KnowledgeNode } from './knowledge-node.entity';

export class KnowledgeEdge {
  [OptionalProps]?: 'uuid' | 'created_at';
  id!: bigint;
  uuid: string = randomUUID();
  source!: KnowledgeNode;
  target!: KnowledgeNode;
  relation!: string; // e.g. WORKS_AT, LOCATED_IN
  description?: string;
  created_at: Date = new Date();
}

export const KnowledgeEdgeSchema = defineEntity<KnowledgeEdge>({
  name: 'knowledge_edge',
  class: KnowledgeEdge,
  properties: {
    id: p.bigint().autoincrement().primary(),
    uuid: p.uuid().unique().onCreate(randomUUID),
    source: () => p.manyToOne(KnowledgeNode),
    target: () => p.manyToOne(KnowledgeNode),
    relation: p.string(),
    description: p.text().nullable(),
    created_at: p.datetime().onCreate(() => new Date()),
  },
});

KnowledgeEdgeSchema.setClass(KnowledgeEdge);
