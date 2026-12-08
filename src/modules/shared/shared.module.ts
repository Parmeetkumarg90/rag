import { Global, Module } from '@nestjs/common';
import { GeminiProcessor } from './infrastructure/processors/gemini.processor';
import { PdfParserProcessor } from './infrastructure/processors/pdf-parser.processor';
import { TextChunkerProcessor } from './infrastructure/processors/text-chunker.processor';

@Global()
@Module({
  providers: [PdfParserProcessor, TextChunkerProcessor, GeminiProcessor],
  exports: [PdfParserProcessor, TextChunkerProcessor, GeminiProcessor],
})
export class SharedModule {}

