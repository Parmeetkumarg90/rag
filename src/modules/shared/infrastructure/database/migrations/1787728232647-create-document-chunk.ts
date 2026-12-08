import { Migration } from '@mikro-orm/migrations';

export class CreateDocumentChunk extends Migration {
  up(): Promise<void> | void {
    this.addSql(`
        CREATE TABLE IF NOT EXISTS "rag_schema"."document_chunk"(
            id BIGSERIAL PRIMARY KEY,
            uuid UUID NOT NULL UNIQUE,
            document_id BIGINT NOT NULL REFERENCES "rag_schema"."document"(id) ON DELETE CASCADE,
            content TEXT NOT NULL,
            embedding VECTOR(1536) NOT NULL,
            metadata JSONB,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            deleted_at TIMESTAMPTZ
        );
    `);
  }

  down(): Promise<void> | void {
    this.addSql(`DROP TABLE IF EXISTS "rag_schema"."document_chunk";`);
  }
}
