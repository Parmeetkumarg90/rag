export function formatPgVector(embedding: number[]): string {
  return `[${embedding.join(',')}]`;
}

