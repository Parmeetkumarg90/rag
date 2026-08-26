import { defineEntity, p, OptionalProps } from '@mikro-orm/core';
import { randomUUID } from 'crypto';

export class KnowledgeNode {
  [OptionalProps]?: 'uuid' | 'created_at';
  id!: bigint;
  uuid: string = randomUUID();
  name!: string;
  type!: string; // e.g. Person, Organization, Location, Concept
  description?: string;
  created_at: Date = new Date();
}

export const KnowledgeNodeSchema = defineEntity<KnowledgeNode>({
  name: 'knowledge_node',
  class: KnowledgeNode,
  properties: {
    id: p.bigint().autoincrement().primary(),
    uuid: p.uuid().unique().onCreate(randomUUID),
    name: p.string().unique(),
    type: p.string(),
    description: p.text().nullable(),
    created_at: p.datetime().onCreate(() => new Date()),
  },
});

KnowledgeNodeSchema.setClass(KnowledgeNode);
