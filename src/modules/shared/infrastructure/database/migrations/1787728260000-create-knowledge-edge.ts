import { Migration } from '@mikro-orm/migrations';

export class CreateKnowledgeEdge extends Migration {
  async up(): Promise<void> {
    this.addSql(`
        CREATE TABLE IF NOT EXISTS "rag_schema"."knowledge_edge"(
            id BIGSERIAL PRIMARY KEY,
            uuid UUID NOT NULL UNIQUE,
            source_id BIGINT NOT NULL REFERENCES "rag_schema"."knowledge_node"(id) ON DELETE CASCADE,
            target_id BIGINT NOT NULL REFERENCES "rag_schema"."knowledge_node"(id) ON DELETE CASCADE,
            relation VARCHAR(255) NOT NULL,
            description TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
  }

  async down(): Promise<void> {
    this.addSql(`DROP TABLE IF EXISTS "rag_schema"."knowledge_edge";`);
  }
}
