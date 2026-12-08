import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/postgresql';
import { randomUUID } from 'crypto';
import { KnowledgeNode } from '../../../domain/document/knowledge-node.entity';

export interface KnowledgeNodeInput {
  name: string;
  type: string;
  description?: string;
}

@Injectable()
export class KnowledgeNodeRepository {
  constructor(private readonly em: EntityManager) {}

  /**
   * Bulk upserts knowledge nodes in O(1) queries:
   * 1. Parameterized multi-row INSERT ... ON CONFLICT (name) DO NOTHING
   * 2. Single SELECT ... WHERE name IN (...) to return all resolved entities
   */
  async upsertMany(
    nodes: KnowledgeNodeInput[],
  ): Promise<Map<string, KnowledgeNode>> {
    const nodeMap = new Map<string, KnowledgeNode>();
    if (nodes.length === 0) return nodeMap;

    const uniqueByName = new Map<string, KnowledgeNodeInput>();
    for (const node of nodes) {
      const cleanName = node.name?.trim();
      if (cleanName && !uniqueByName.has(cleanName)) {
        uniqueByName.set(cleanName, { ...node, name: cleanName });
      }
    }

    const deduped = Array.from(uniqueByName.values());
    if (deduped.length === 0) return nodeMap;

    const now = new Date();
    const placeholders: string[] = [];
    const params: any[] = [];

    for (const node of deduped) {
      placeholders.push('(?, ?, ?, ?, ?)');
      params.push(
        randomUUID(),
        node.name,
        node.type || 'Concept',
        node.description ?? null,
        now,
      );
    }

    await this.em.execute(
      `INSERT INTO "rag_schema"."knowledge_node" (uuid, name, type, description, created_at)
       VALUES ${placeholders.join(', ')}
       ON CONFLICT (name) DO NOTHING`,
      params,
    );

    const names = deduped.map((n) => n.name);
    const resolved = await this.em.find(KnowledgeNode, {
      name: { $in: names },
    });

    for (const entity of resolved) {
      nodeMap.set(entity.name, entity);
    }

    return nodeMap;
  }
}

