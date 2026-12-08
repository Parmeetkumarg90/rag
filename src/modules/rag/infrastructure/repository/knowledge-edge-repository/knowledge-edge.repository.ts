import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/postgresql';
import { KnowledgeEdge } from '../../../domain/document/knowledge-edge.entity';
import { KnowledgeNode } from '../../../domain/document/knowledge-node.entity';

export interface KnowledgeEdgeInput {
  source: KnowledgeNode;
  target: KnowledgeNode;
  relation: string;
  description?: string;
}

@Injectable()
export class KnowledgeEdgeRepository {
  constructor(private readonly em: EntityManager) {}

  /**
   * Bulk inserts unique knowledge edges in O(1) queries:
   * 1. Single SELECT for existing edges among the involved source/target nodes
   * 2. Single batched em.persist + flush for all non-duplicate edges
   */
  async insertManyIgnoreDuplicates(
    edges: KnowledgeEdgeInput[],
  ): Promise<number> {
    if (edges.length === 0) return 0;

    const uniqueByKey = new Map<string, KnowledgeEdgeInput>();
    for (const edge of edges) {
      const relation = edge.relation?.trim();
      if (!edge.source || !edge.target || !relation) continue;
      const key = `${edge.source.id}::${edge.target.id}::${relation}`;
      if (!uniqueByKey.has(key)) {
        uniqueByKey.set(key, { ...edge, relation });
      }
    }

    const deduped = Array.from(uniqueByKey.values());
    if (deduped.length === 0) return 0;

    const sourceIds = Array.from(
      new Set(deduped.map((e) => e.source.id)),
    );
    const targetIds = Array.from(
      new Set(deduped.map((e) => e.target.id)),
    );

    const existingEdges = await this.em.find(KnowledgeEdge, {
      source: { $in: sourceIds },
      target: { $in: targetIds },
    });

    const existingKeys = new Set(
      existingEdges.map(
        (e) => `${e.source.id}::${e.target.id}::${e.relation}`,
      ),
    );

    let inserted = 0;
    for (const [key, edge] of uniqueByKey.entries()) {
      if (!existingKeys.has(key)) {
        const entity = this.em.create(KnowledgeEdge, {
          source: edge.source,
          target: edge.target,
          relation: edge.relation,
          description: edge.description,
        });
        this.em.persist(entity);
        inserted++;
      }
    }

    if (inserted > 0) {
      await this.em.flush();
    }

    return inserted;
  }

  /**
   * Searches related knowledge graph facts in a single CTE SQL query (O(1) roundtrip).
   */
  async searchRelatedFacts(
    words: string[],
    limit = 10,
  ): Promise<
    {
      relation: string;
      description: string | null;
      source_name: string;
      target_name: string;
    }[]
  > {
    if (words.length === 0) return [];

    const patterns = words.map((w) => `%${w}%`);
    const arrayPlaceholders = words.map(() => '?').join(', ');

    return this.em.execute<
      {
        relation: string;
        description: string | null;
        source_name: string;
        target_name: string;
      }[]
    >(
      `WITH matched_nodes AS (
         SELECT id
         FROM "rag_schema"."knowledge_node"
         WHERE name ILIKE ANY(ARRAY[${arrayPlaceholders}])
         LIMIT 10
       )
       SELECT e.relation, e.description, s.name as source_name, t.name as target_name
       FROM "rag_schema"."knowledge_edge" e
       JOIN "rag_schema"."knowledge_node" s ON e.source_id = s.id
       JOIN "rag_schema"."knowledge_node" t ON e.target_id = t.id
       WHERE e.source_id IN (SELECT id FROM matched_nodes)
          OR e.target_id IN (SELECT id FROM matched_nodes)
       LIMIT ?`,
      [...patterns, limit],
    );
  }
}

