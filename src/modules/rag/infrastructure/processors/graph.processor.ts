import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parseCleanJson } from '../../../shared/infrastructure/helpers/json-parser.helper';
import {
  KnowledgeEdgeInput,
  KnowledgeEdgeRepository,
} from '../repository/knowledge-edge-repository/knowledge-edge.repository';
import {
  KnowledgeNodeInput,
  KnowledgeNodeRepository,
} from '../repository/knowledge-node-repository/knowledge-node.repository';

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
    private readonly knowledgeNodeRepository: KnowledgeNodeRepository,
    private readonly knowledgeEdgeRepository: KnowledgeEdgeRepository,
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
   * Extracts entities and relationships across all document chunks,
   * then persists the entire graph in O(1) bulk database operations.
   */
  async extractAndSaveGraphBatch(chunkContents: string[]): Promise<void> {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (!apiKey || apiKey === 'DUMMY_KEY' || chunkContents.length === 0) {
      return;
    }

    try {
      const allNodes: KnowledgeNodeInput[] = [];
      const rawEdges: {
        source: string;
        target: string;
        relation: string;
        description?: string;
      }[] = [];

      // Bounded concurrency (batches of 5) for LLM extraction
      const concurrency = 5;
      for (let i = 0; i < chunkContents.length; i += concurrency) {
        const batch = chunkContents.slice(i, i + concurrency);
        const results = await Promise.all(
          batch.map((content) => this.extractGraphFromChunk(content)),
        );

        for (const graphData of results) {
          if (!graphData) continue;
          if (Array.isArray(graphData.nodes)) {
            allNodes.push(...graphData.nodes);
          }
          if (Array.isArray(graphData.edges)) {
            rawEdges.push(...graphData.edges);
          }
        }
      }

      if (allNodes.length === 0 && rawEdges.length === 0) return;

      // Ensure any node referenced in an edge is also present in node upsert
      const nodeNames = new Set(allNodes.map((n) => n.name?.trim()).filter(Boolean));
      for (const edge of rawEdges) {
        if (edge.source?.trim() && !nodeNames.has(edge.source.trim())) {
          allNodes.push({ name: edge.source.trim(), type: 'Concept' });
          nodeNames.add(edge.source.trim());
        }
        if (edge.target?.trim() && !nodeNames.has(edge.target.trim())) {
          allNodes.push({ name: edge.target.trim(), type: 'Concept' });
          nodeNames.add(edge.target.trim());
        }
      }

      // O(1) bulk node upsert + resolution
      const nodeMap = await this.knowledgeNodeRepository.upsertMany(allNodes);

      // Map edges to resolved entities and O(1) bulk insert
      const edgeInputs: KnowledgeEdgeInput[] = [];
      for (const edge of rawEdges) {
        const source = nodeMap.get(edge.source?.trim());
        const target = nodeMap.get(edge.target?.trim());
        if (source && target && edge.relation?.trim()) {
          edgeInputs.push({
            source,
            target,
            relation: edge.relation.trim(),
            description: edge.description,
          });
        }
      }

      await this.knowledgeEdgeRepository.insertManyIgnoreDuplicates(edgeInputs);
    } catch (error) {
      this.logger.error('Failed to extract and save graph batch:', error);
    }
  }

  private async extractGraphFromChunk(
    chunkContent: string,
  ): Promise<ExtractedGraph | null> {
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
      return parseCleanJson<ExtractedGraph>(response.content.toString());
    } catch (error) {
      this.logger.warn('Failed to parse graph from chunk:', error);
      return null;
    }
  }

  /**
   * Searches Knowledge Graph relations in a single O(1) CTE query
   */
  async searchGraph(query: string, limit = 10): Promise<string> {
    const words = query
      .split(/\s+/)
      .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
      .filter((w) => w.length > 3);

    if (words.length === 0) return '';

    try {
      const rawEdges = await this.knowledgeEdgeRepository.searchRelatedFacts(
        words,
        limit,
      );

      return rawEdges
        .map(
          (edge) =>
            `- [${edge.source_name}] --(${edge.relation})--> [${edge.target_name}] : ${edge.description || 'no details'}`,
        )
        .join('\n');
    } catch (error) {
      this.logger.error('Graph search failed:', error);
      return '';
    }
  }
}

