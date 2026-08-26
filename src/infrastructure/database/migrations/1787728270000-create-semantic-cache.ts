import { Migration } from '@mikro-orm/migrations';

export class CreateSemanticCache extends Migration {
  async up(): Promise<void> {
    this.addSql(`
        CREATE TABLE IF NOT EXISTS "rag_schema"."semantic_cache"(
            id BIGSERIAL PRIMARY KEY,
            uuid UUID NOT NULL UNIQUE,
            query TEXT NOT NULL,
            embedding vector(1536) NOT NULL,
            answer TEXT NOT NULL,
            steps JSON NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);

    // Create an index for vector searches
    this.addSql(`
        CREATE INDEX IF NOT EXISTS semantic_cache_embedding_idx 
        ON "rag_schema"."semantic_cache" 
        USING hnsw (embedding vector_cosine_ops);
    `);
  }

  async down(): Promise<void> {
    this.addSql(`DROP TABLE IF EXISTS "rag_schema"."semantic_cache";`);
  }
}
