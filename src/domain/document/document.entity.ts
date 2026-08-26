import { defineEntity, p } from '@mikro-orm/core';
import { randomUUID } from 'crypto';

const DocumentSchema = defineEntity({
  name: 'document',
  properties: {
    id: p.bigint().autoincrement().primary(),
    uuid: p.uuid().unique().onCreate(randomUUID),
    name: p.string(),
    url: p.text(),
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

export class Document extends DocumentSchema.class {}
DocumentSchema.setClass(Document);
