import { Migration } from '@mikro-orm/migrations';

export class CreateKnowledgeNode extends Migration {
  async up(): Promise<void> {
    this.addSql(`
        CREATE TABLE IF NOT EXISTS "rag_schema"."knowledge_node"(
            id BIGSERIAL PRIMARY KEY,
            uuid UUID NOT NULL UNIQUE,
            name VARCHAR(255) NOT NULL UNIQUE,
            type VARCHAR(255) NOT NULL,
            description TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
  }

  async down(): Promise<void> {
    this.addSql(`DROP TABLE IF EXISTS "rag_schema"."knowledge_node";`);
  }
}
