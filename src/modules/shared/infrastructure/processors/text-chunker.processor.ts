import { Injectable } from '@nestjs/common';
import { splitText } from '../helpers/text-splitter.helper';

@Injectable()
export class TextChunkerProcessor {
  async chunkText(
    text: string,
    chunkSize = 1000,
    chunkOverlap = 200,
  ): Promise<string[]> {
    return splitText(text, chunkSize, chunkOverlap);
  }
}

