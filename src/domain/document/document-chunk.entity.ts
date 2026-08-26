import { defineEntity, OptionalProps, p } from '@mikro-orm/core';
import { randomUUID } from 'crypto';
import { VectorType } from '../../infrastructure/database/types/vector.type';
import { DocumentChunkRepository } from './document-chunk.repository';
import { Document } from './document.entity';

export class DocumentChunk {
  [OptionalProps]?: 'uuid' | 'created_at' | 'updated_at';
  id!: bigint;
  uuid: string = randomUUID();
  document!: Document;
  content!: string;
  embedding!: number[];
  metadata?: any;
  created_at: Date = new Date();
  updated_at: Date = new Date();
  deleted_at?: Date;
}

const DocumentChunkSchema = defineEntity<DocumentChunk>({
  name: 'document_chunk',
  class: DocumentChunk,
  repository: () => DocumentChunkRepository,
  properties: {
    id: p.bigint().autoincrement().primary(),
    uuid: p.uuid().unique().onCreate(randomUUID),
    document: () => p.manyToOne(Document),
    content: p.text(),
    embedding: { type: new VectorType(), length: 1536 },
    metadata: p.json().nullable(),
    created_at: p.datetime().onCreate(() => new Date()),
    updated_at: p
      .datetime()
      .onCreate(() => new Date())
      .onUpdate(() => new Date()),
    deleted_at: p.datetime().nullable(),
  },
});

DocumentChunkSchema.setClass(DocumentChunk);
