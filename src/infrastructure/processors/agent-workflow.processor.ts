import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import {
  CompiledStateGraph,
  END,
  START,
  StateGraph,
} from '@langchain/langgraph';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentChunk } from '../../domain/document/document-chunk.entity';
import { DocumentChunkRepository } from '../../domain/document/document-chunk.repository';
import { GeminiProcessor } from './gemini.processor';
import { GraphProcessor } from './graph.processor';

export interface MultiAgentState {
  query: string;
  optimizedQuery: string;
  documentContext: string;
  graphContext: string;
  nextAgent: string;
  steps: string[];
  answer: string;
}

@Injectable()
export class AgentWorkflowProcessor {
  private readonly logger = new Logger(AgentWorkflowProcessor.name);
  private llm: ChatGoogleGenerativeAI;
  private agentGraph: CompiledStateGraph<MultiAgentState, any, any>;

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(DocumentChunk)
    private readonly documentChunkRepository: DocumentChunkRepository,
    private readonly geminiProcessor: GeminiProcessor,
    private readonly graphProcessor: GraphProcessor,
  ) {
    const apiKey =
      this.configService.get<string>('GEMINI_API_KEY') || 'DUMMY_KEY';

    this.llm = new ChatGoogleGenerativeAI({
      apiKey,
      model: 'gemini-2.5-flash',
      temperature: 0.1,
    });

    this.setupMultiAgentGraph();
  }

  /**
   * Builds the LangGraph Multi-Agent topology
   */
  /**
   * Supervisor Agent (Router) Node
   */
  private async supervisorNode(
    state: MultiAgentState,
  ): Promise<Partial<MultiAgentState>> {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (!apiKey || apiKey === 'DUMMY_KEY') {
      return { nextAgent: 'synthesize', steps: ['supervisor_fallback'] };
    }

    const prompt = `You are a Supervisor Agent routing queries to specialist agents.
We have:
- A "Document Specialist" agent (who retrieves raw text passages).
- A "Graph Specialist" agent (who retrieves knowledge graph relationships).

Current History/Steps Taken: ${state.steps.join(', ')}
User Query: "${state.query}"
Document Context: "${state.documentContext ? 'retrieved' : 'empty'}"
Graph Context: "${state.graphContext ? 'retrieved' : 'empty'}"

Decide which specialist agent should run next. If we already have retrieved data or cannot query further, route to the synthesizer to generate the final response.
Output ONLY one of these strings: "doc_worker", "graph_worker", or "synthesize". Do not add any punctuation or quotes.

Next Agent:`;

    const response = await this.llm.invoke(prompt);
    const decision = response.content.toString().trim().toLowerCase();

    let nextAgent = 'synthesize';
    if (decision.includes('doc')) nextAgent = 'doc_worker';
    else if (decision.includes('graph')) nextAgent = 'graph_worker';

    // Avoid infinite routing loops
    if (state.steps.includes('doc_worker_run') && nextAgent === 'doc_worker') {
      nextAgent = 'synthesize';
    }
    if (
      state.steps.includes('graph_worker_run') &&
      nextAgent === 'graph_worker'
    ) {
      nextAgent = 'synthesize';
    }

    this.logger.log(`Supervisor routing to: ${nextAgent}`);
    return {
      nextAgent,
      steps: ['supervisor_route'],
    };
  }

  /**
   * Document Specialist Worker Node
   */
  private async documentWorkerNode(
    state: MultiAgentState,
  ): Promise<Partial<MultiAgentState>> {
    this.logger.log(
      'Document Specialist Agent retrieving vector/hybrid facts...',
    );
    const optimized = await this.geminiProcessor.rewriteQuery(state.query);
    const embedding = await this.geminiProcessor.generateEmbedding(optimized);

    const retrieved = await this.documentChunkRepository.hybridSearch(
      embedding,
      optimized,
      10,
    );

    // Relevance score and Rerank chunks
    const scored: { content: string; score: number }[] = [];
    for (const chunk of retrieved) {
      const score = await this.geminiProcessor.scoreRelevance(
        optimized,
        chunk.content,
      );
      scored.push({ content: chunk.content, score });
    }

    scored.sort((a, b) => b.score - a.score);
    const docContext = scored
      .slice(0, 3)
      .map((c) => c.content)
      .join('\n\n---\n\n');

    return {
      optimizedQuery: optimized,
      documentContext: docContext,
      nextAgent: 'supervisor',
      steps: ['doc_worker_run'],
    };
  }

  /**
   * Graph Specialist Worker Node
   */
  private async graphWorkerNode(
    state: MultiAgentState,
  ): Promise<Partial<MultiAgentState>> {
    this.logger.log(
      'Graph Specialist Agent retrieving relational graph facts...',
    );
    const graphFacts = await this.graphProcessor.searchGraph(state.query);

    return {
      graphContext: graphFacts,
      nextAgent: 'supervisor',
      steps: ['graph_worker_run'],
    };
  }

  /**
   * Responder/Synthesizer Agent Node
   */
  private async synthesizerNode(
    state: MultiAgentState,
  ): Promise<Partial<MultiAgentState>> {
    this.logger.log('Synthesizer Agent compiling final response...');
    const combinedContext = [
      state.documentContext &&
        `--- Document Context ---\n${state.documentContext}`,
      state.graphContext &&
        `--- Knowledge Graph Context ---\n${state.graphContext}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    if (!combinedContext.trim()) {
      return {
        answer:
          'I cannot find enough facts in the documents or knowledge graph to answer the query.',
        nextAgent: 'end',
        steps: ['synthesizer_run_empty'],
      };
    }

    const prompt = `You are a Synthesizer Agent. Given the retrieved information below, write a comprehensive, accurate answer to the user's query.

Context facts:
${combinedContext}

Question: ${state.query}
Answer:`;

    const response = await this.llm.invoke(prompt);
    return {
      answer: response.content.toString(),
      nextAgent: 'end',
      steps: ['synthesizer_run'],
    };
  }

  /**
   * LangGraph Edge Routing Function
   */
  private routingFunction(state: MultiAgentState): string {
    if (state.nextAgent === 'doc_worker') return 'doc_worker';
    if (state.nextAgent === 'graph_worker') return 'graph_worker';
    return 'synthesize';
  }

  /**
   * Builds the LangGraph Multi-Agent topology
   */
  private setupMultiAgentGraph() {
    this.agentGraph = new StateGraph<MultiAgentState>({
      channels: {
        query: null,
        optimizedQuery: null,
        documentContext: {
          reducer: (a: string, b: string) => b || a,
          default: () => '',
        },
        graphContext: {
          reducer: (a: string, b: string) => b || a,
          default: () => '',
        },
        nextAgent: {
          reducer: (a: string, b: string) => b || a,
          default: () => 'supervisor',
        },
        steps: {
          reducer: (a: string[], b: string[]) => a.concat(b),
          default: () => [],
        },
        answer: null,
      },
    })
      .addNode('supervisor', this.supervisorNode.bind(this))
      .addNode('doc_worker', this.documentWorkerNode.bind(this))
      .addNode('graph_worker', this.graphWorkerNode.bind(this))
      .addNode('synthesize', this.synthesizerNode.bind(this))

      .addEdge(START, 'supervisor')
      .addConditionalEdges('supervisor', this.routingFunction.bind(this), {
        doc_worker: 'doc_worker',
        graph_worker: 'graph_worker',
        synthesize: 'synthesize',
      })
      .addEdge('doc_worker', 'supervisor')
      .addEdge('graph_worker', 'supervisor')
      .addEdge('synthesize', END)
      .compile();
  }

  /**
   * Executes the LangGraph agent state loop
   */
  async run(query: string): Promise<{ answer: string; steps: string[] }> {
    try {
      const result = (await this.agentGraph.invoke({
        query,
      })) as unknown as MultiAgentState;
      return {
        answer: result.answer,
        steps: result.steps,
      };
    } catch (error) {
      this.logger.error('Agent workflow execution failed:', error);
      return {
        answer: 'Agent workflow system error.',
        steps: ['error'],
      };
    }
  }
}
