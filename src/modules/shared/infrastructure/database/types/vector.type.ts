import { Type } from '@mikro-orm/core';

export class VectorType extends Type<number[] | null, string | null> {
  convertToDatabaseValue(value: number[] | null | undefined): string | null {
    if (!value) return null;
    return `[${value.join(',')}]`;
  }

  convertToJSValue(value: string | null | undefined): number[] | null {
    if (!value) return null;
    return value
      .replace(/[\[\]]/g, '')
      .split(',')
      .map(Number);
  }

  getColumnType(prop: { length?: number }): string {
    return `vector(${prop.length || 1536})`;
  }
}
