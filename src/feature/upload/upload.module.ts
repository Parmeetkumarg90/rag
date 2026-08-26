import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';
import { DocumentChunk } from '../../domain/document/document-chunk.entity';
import { Document } from '../../domain/document/document.entity';
import { KnowledgeEdge } from '../../domain/document/knowledge-edge.entity';
import { KnowledgeNode } from '../../domain/document/knowledge-node.entity';
import { GeminiProcessor } from '../../infrastructure/processors/gemini.processor';
import { GraphProcessor } from '../../infrastructure/processors/graph.processor';
import { PdfParserProcessor } from '../../infrastructure/processors/pdf-parser.processor';
import { TextChunkerProcessor } from '../../infrastructure/processors/text-chunker.processor';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';

@Module({
  imports: [
    MikroOrmModule.forFeature([
      Document,
      DocumentChunk,
      KnowledgeNode,
      KnowledgeEdge,
    ]),
  ],
  controllers: [UploadController],
  providers: [
    UploadService,
    PdfParserProcessor,
    TextChunkerProcessor,
    GeminiProcessor,
    GraphProcessor,
  ],
  exports: [UploadService],
})
export class UploadModule {}
