import { defineEntity, OptionalProps, p } from '@mikro-orm/core';
import { randomUUID } from 'crypto';

export class Document {
  [OptionalProps]?: 'uuid' | 'created_at' | 'updated_at';
  id!: bigint;
  uuid: string = randomUUID();
  name!: string;
  url!: string;
  created_at: Date = new Date();
  updated_at: Date = new Date();
  deleted_at?: Date;
}

export const DocumentSchema = defineEntity<Document>({
  name: 'document',
  class: Document,
  properties: {
    id: p.bigint().autoincrement().primary(),
    uuid: p.uuid().unique().onCreate(randomUUID),
    name: p.string(),
    url: p.text(),
    created_at: p.datetime().onCreate(() => new Date()),
    updated_at: p
      .datetime()
      .onCreate(() => new Date())
      .onUpdate(() => new Date()),
    deleted_at: p.datetime().nullable(),
  },
});

DocumentSchema.setClass(Document);

