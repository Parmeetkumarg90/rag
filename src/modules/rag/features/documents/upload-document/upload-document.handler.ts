import { BadRequestException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { GeminiProcessor } from '../../../../shared/infrastructure/processors/gemini.processor';
import { PdfParserProcessor } from '../../../../shared/infrastructure/processors/pdf-parser.processor';
import { TextChunkerProcessor } from '../../../../shared/infrastructure/processors/text-chunker.processor';
import { Document } from '../../../domain/document/document.entity';
import { GraphProcessor } from '../../../infrastructure/processors/graph.processor';
import { DocumentRepository } from '../../../infrastructure/repository/document-repository/document.repository';
import { UploadDocumentCommand } from './upload-document.command';

@CommandHandler(UploadDocumentCommand)
export class UploadDocumentHandler
  implements ICommandHandler<UploadDocumentCommand, Document>
{
  constructor(
    private readonly documentRepository: DocumentRepository,
    private readonly pdfParser: PdfParserProcessor,
    private readonly textChunker: TextChunkerProcessor,
    private readonly geminiProcessor: GeminiProcessor,
    private readonly graphProcessor: GraphProcessor,
  ) {}

  async execute(command: UploadDocumentCommand): Promise<Document> {
    const { fileBuffer, fileName, mimeType } = command;

    // 1. Extract text
    let textContent = '';
    if (mimeType === 'application/pdf') {
      textContent = await this.pdfParser.parse(fileBuffer);
    } else {
      textContent = fileBuffer.toString('utf-8');
    }

    if (!textContent.trim()) {
      throw new BadRequestException(
        'Document is empty or text could not be extracted.',
      );
    }

    // 2. Chunk text
    const chunks = await this.textChunker.chunkText(textContent, 1000, 200);

    // 3. Batch embed all chunks in O(1) API call & extract knowledge graph in O(1) DB queries
    const [embeddings] = await Promise.all([
      this.geminiProcessor.generateEmbeddingsBatch(chunks),
      this.graphProcessor.extractAndSaveGraphBatch(chunks),
    ]);

    // 4. Persist Document + all DocumentChunks in a single O(1) transaction flush
    const chunksData = chunks.map((content, index) => ({
      content,
      embedding: embeddings[index],
      metadata: { index, fileName },
    }));

    return this.documentRepository.createWithChunks(
      { name: fileName, url: `uploads/${fileName}` },
      chunksData,
    );
  }
}

