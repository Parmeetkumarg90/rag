import { defineEntity, p } from '@mikro-orm/core';
import { randomUUID } from 'crypto';
import { VectorType } from '../../infrastructure/database/types/vector.type';
import { Document } from './document.entity';

const DocumentChunkSchema = defineEntity({
  name: 'document_chunk',
  properties: {
    id: p.bigint().autoincrement().primary(),
    uuid: p.uuid().unique().default(randomUUID()),
    document: () => p.manyToOne(Document),
    content: p.text(),
    embedding: { type: VectorType, length: 1536 },
    metadata: p.json().nullable(),
    created_at: {
      type: 'datetime',
      columnType: 'timestamptz',
      onCreate: () => new Date(),
    },
    updated_at: {
      type: 'datetime',
      columnType: 'timestamptz',
      onUpdate: () => new Date(),
    },
    deleted_at: { type: 'datetime', columnType: 'timestamptz', nullable: true },
  },
});

export class DocumentChunk extends DocumentChunkSchema.class {}
DocumentChunkSchema.setClass(DocumentChunk);
