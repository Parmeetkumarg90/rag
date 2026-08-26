import {
  ChatGoogleGenerativeAI,
  GoogleGenerativeAIEmbeddings,
} from '@langchain/google-genai';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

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
   * Relevance scoring for reranking retrieved chunks
   */
  async scoreRelevance(query: string, chunkContent: string): Promise<number> {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (!apiKey || apiKey === 'DUMMY_KEY') return 1.0;

    try {
      const prompt = `Grade the relevance of the document passage to the query on a scale of 0 to 10. A score of 0 means completely irrelevant, and 10 means highly relevant and contains direct answers.
Return ONLY a single integer score. Do not explain your reasoning.

Query: "${query}"
Passage:
"${chunkContent}"

Score:`;

      const response = await this.llm.invoke(prompt);
      const scoreStr = response.content.toString().trim();
      return parseInt(scoreStr, 10) || 0;
    } catch (error) {
      this.logger.error('Failed to score relevance:', error);
      return 0;
    }
  }
}
