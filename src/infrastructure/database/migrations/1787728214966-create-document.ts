import { Migration } from '@mikro-orm/migrations';

export class CreateDocument extends Migration {
  up(): Promise<void> | void {
    this.addSql(`CREATE EXTENSION IF NOT EXISTS vector;`);
    this.addSql(`CREATE SCHEMA IF NOT EXISTS "rag_schema";`);
    this.addSql(`
        CREATE TABLE IF NOT EXISTS "rag_schema"."document"(
            id BIGSERIAL PRIMARY KEY,
            uuid UUID NOT NULL UNIQUE,
            name VARCHAR(255) NOT NULL,
            url TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            deleted_at TIMESTAMPTZ
        );
    `);
  }

  down(): Promise<void> | void {
    this.addSql(`DROP TABLE IF EXISTS "rag_schema"."document";`);
  }
}
