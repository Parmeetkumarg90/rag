import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/postgresql';
import { Document } from '../../../domain/document/document.entity';
import { DocumentChunk } from '../../../domain/document/document-chunk.entity';

export interface CreateDocumentChunkInput {
  content: string;
  embedding: number[];
  metadata?: Record<string, any>;
}

@Injectable()
export class DocumentRepository {
  constructor(private readonly em: EntityManager) {}

  async create(data: { name: string; url: string }): Promise<Document> {
    const document = this.em.create(Document, data);
    await this.em.persist(document).flush();
    return document;
  }

  /**
   * Persists a Document and all of its DocumentChunks in a single O(1) unit-of-work flush.
   */
  async createWithChunks(
    docData: { name: string; url: string },
    chunksData: CreateDocumentChunkInput[],
  ): Promise<Document> {
    const document = this.em.create(Document, docData);
    this.em.persist(document);

    for (const chunk of chunksData) {
      const chunkEntity = this.em.create(DocumentChunk, {
        document,
        content: chunk.content,
        embedding: chunk.embedding,
        metadata: chunk.metadata,
      });
      this.em.persist(chunkEntity);
    }

    await this.em.flush();
    return document;
  }

  async findByUuid(uuid: string): Promise<Document | null> {
    return this.em.findOne(Document, { uuid, deleted_at: null });
  }
}

