import {
  ChatGoogleGenerativeAI,
  GoogleGenerativeAIEmbeddings,
} from '@langchain/google-genai';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parseCleanJson } from '../helpers/json-parser.helper';

@Injectable()
export class GeminiProcessor {
  private readonly logger = new Logger(GeminiProcessor.name);
  private embeddings: GoogleGenerativeAIEmbeddings;
  private llm: ChatGoogleGenerativeAI;

  constructor(private readonly configService: ConfigService) {
    const apiKey =
      this.configService.get<string>('GEMINI_API_KEY') || 'DUMMY_KEY';

    this.embeddings = new GoogleGenerativeAIEmbeddings({
      apiKey,
      model: 'text-embedding-004',
    });

    this.llm = new ChatGoogleGenerativeAI({
      apiKey,
      model: 'gemini-2.5-flash',
      temperature: 0.1,
    });
  }

  /**
   * Generates a 1536-dimension float vector for a given string
   */
  async generateEmbedding(text: string): Promise<number[]> {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (!apiKey || apiKey === 'DUMMY_KEY') {
      return new Array(1536).fill(0);
    }
    try {
      return await this.embeddings.embedQuery(text);
    } catch (error) {
      this.logger.error('Failed to generate embedding:', error);
      return new Array(1536).fill(0);
    }
  }

  /**
   * Generates embeddings for multiple text chunks in a single O(1) batch API call
   */
  async generateEmbeddingsBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (!apiKey || apiKey === 'DUMMY_KEY') {
      return texts.map(() => new Array(1536).fill(0));
    }
    try {
      return await this.embeddings.embedDocuments(texts);
    } catch (error) {
      this.logger.error('Failed to generate batch embeddings:', error);
      return texts.map(() => new Array(1536).fill(0));
    }
  }

  /**
   * Rewrites query to optimize search retrieval
   */
  async rewriteQuery(query: string): Promise<string> {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (!apiKey || apiKey === 'DUMMY_KEY') return query;

    try {
      const prompt = `You are a search query optimizer. Given a user query, rewrite it to improve search retrieval (e.g. by removing conversational filler, expanding keywords, or converting it to a search statement). Return ONLY the optimized query. Do not add any explanation or quotes.

Original query: "${query}"
Optimized query:`;

      const response = await this.llm.invoke(prompt);
      return response.content.toString().trim() || query;
    } catch (error) {
      this.logger.error('Failed to rewrite query:', error);
      return query;
    }
  }

  /**
   * Batch relevance scoring for reranking all retrieved chunks in a single O(1) LLM call
   */
  async scoreRelevanceBatch(
    query: string,
    passages: string[],
  ): Promise<number[]> {
    if (passages.length === 0) return [];
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (!apiKey || apiKey === 'DUMMY_KEY') {
      return passages.map(() => 1.0);
    }

    try {
      const numberedPassages = passages
        .map((p, idx) => `[${idx}] ${p}`)
        .join('\n\n---\n\n');

      const prompt = `Grade the relevance of each numbered passage to the query on a scale of 0 to 10 (0 = completely irrelevant, 10 = highly relevant and contains direct answers).
Output ONLY a valid JSON array of integers with length ${passages.length}, where index i corresponds to passage [i]. Do not explain.

Query: "${query}"

Passages:
${numberedPassages}`;

      const response = await this.llm.invoke(prompt);
      const scores = parseCleanJson<number[]>(response.content.toString());
      if (Array.isArray(scores) && scores.length === passages.length) {
        return scores.map((s) => Number(s) || 0);
      }
      return passages.map(() => 0);
    } catch (error) {
      this.logger.error('Failed to score relevance batch:', error);
      return passages.map(() => 0);
    }
  }
}

