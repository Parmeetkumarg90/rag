import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { KnowledgeEdge } from '../../domain/document/knowledge-edge.entity';
import { KnowledgeNode } from '../../domain/document/knowledge-node.entity';
import { parseCleanJson } from '../helpers/json-parser.helper';

interface ExtractedGraph {
  nodes: { name: string; type: string; description?: string }[];
  edges: {
    source: string;
    target: string;
    relation: string;
    description?: string;
  }[];
}

@Injectable()
export class GraphProcessor {
  private readonly logger = new Logger(GraphProcessor.name);
  private llm: ChatGoogleGenerativeAI;

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(KnowledgeNode)
    private readonly nodeRepository: EntityRepository<KnowledgeNode>,
    @InjectRepository(KnowledgeEdge)
    private readonly edgeRepository: EntityRepository<KnowledgeEdge>,
  ) {
    const apiKey =
      this.configService.get<string>('GEMINI_API_KEY') || 'DUMMY_KEY';
    this.llm = new ChatGoogleGenerativeAI({
      apiKey,
      model: 'gemini-2.5-flash',
      temperature: 0.1,
    });
  }

  /**
   * Extracts entities and relationships from chunks using Gemini structured JSON outputs
   */
  async extractAndSaveGraph(chunkContent: string): Promise<void> {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (!apiKey || apiKey === 'DUMMY_KEY') return;

    try {
      const prompt = `From the text passage provided, extract a list of entities (people, organizations, locations, concepts, products) and relationships between them. Output ONLY a valid JSON object matching the following structure without markdown formatting or code blocks:
{
  "nodes": [
    { "name": "Entity Name", "type": "Person/Organization/Location/Concept", "description": "brief context" }
  ],
  "edges": [
    { "source": "Entity Name 1", "target": "Entity Name 2", "relation": "relationship type like WORKS_AT, LOCATED_IN, RELATED_TO", "description": "context" }
  ]
}

Passage:
"${chunkContent}"`;

      const response = await this.llm.invoke(prompt);
      const graphData = parseCleanJson<ExtractedGraph>(
        response.content.toString(),
      );
      if (!graphData.nodes && !graphData.edges) return;

      const nodeMap = new Map<string, KnowledgeNode>();

      // 1. Save Nodes
      for (const node of graphData.nodes || []) {
        let existingNode = await this.nodeRepository.findOne({
          name: node.name,
        });
        if (!existingNode) {
          existingNode = this.nodeRepository.create({
            name: node.name,
            type: node.type,
            description: node.description,
          });
          const em = this.nodeRepository.getEntityManager();
          em.persist(existingNode);
          await em.flush();
        }
        nodeMap.set(node.name, existingNode);
      }

      // 2. Save Edges
      for (const edge of graphData.edges || []) {
        const sourceNode =
          nodeMap.get(edge.source) ||
          (await this.nodeRepository.findOne({ name: edge.source }));
        const targetNode =
          nodeMap.get(edge.target) ||
          (await this.nodeRepository.findOne({ name: edge.target }));

        if (sourceNode && targetNode) {
          const existingEdge = await this.edgeRepository.findOne({
            source: sourceNode,
            target: targetNode,
            relation: edge.relation,
          });

          if (!existingEdge) {
            const graphEdge = this.edgeRepository.create({
              source: sourceNode,
              target: targetNode,
              relation: edge.relation,
              description: edge.description,
            });
            const em = this.edgeRepository.getEntityManager();
            em.persist(graphEdge);
            await em.flush();
          }
        }
      }
    } catch (error) {
      this.logger.error('Failed to extract and save graph:', error);
    }
  }

  /**
   * Searches Knowledge Graph relations
   */
  async searchGraph(query: string, limit = 10): Promise<string> {
    const em = this.nodeRepository.getEntityManager();
    const words = query
      .split(/\s+/)
      .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
      .filter((w) => w.length > 3);

    if (words.length === 0) return '';

    try {
      const rawNodes = await em.execute<any[]>(
        `SELECT id, name, type, description FROM "rag_schema"."knowledge_node" 
         WHERE name ILIKE ANY(ARRAY[${words.map(() => '?').join(', ')}]) 
         LIMIT 10`,
        words.map((w) => `%${w}%`),
      );

      if (rawNodes.length === 0) return '';

      const nodeIds = rawNodes.map((n) => n.id);
      const edgePlaceholders = nodeIds.map(() => '?').join(', ');

      const rawEdges = await em.execute<any[]>(
        `SELECT e.relation, e.description, s.name as source_name, t.name as target_name 
         FROM "rag_schema"."knowledge_edge" e
         JOIN "rag_schema"."knowledge_node" s ON e.source_id = s.id
         JOIN "rag_schema"."knowledge_node" t ON e.target_id = t.id
         WHERE e.source_id IN (${edgePlaceholders}) OR e.target_id IN (${edgePlaceholders})
         LIMIT ?`,
        [...nodeIds, ...nodeIds, limit],
      );

      const graphFacts = rawEdges
        .map(
          (edge) =>
            `- [${edge.source_name}] --(${edge.relation})--> [${edge.target_name}] : ${edge.description || 'no details'}`,
        )
        .join('\n');

      return graphFacts ? `Knowledge Graph Relationships:\n${graphFacts}` : '';
    } catch (error) {
      this.logger.error('Failed to query graph:', error);
      return '';
    }
  }
}
