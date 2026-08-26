import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Injectable, Logger } from '@nestjs/common';
import { DocumentChunk } from '../../domain/document/document-chunk.entity';
import { Document } from '../../domain/document/document.entity';
import { GeminiProcessor } from '../../infrastructure/processors/gemini.processor';
import { GraphProcessor } from '../../infrastructure/processors/graph.processor';
import { PdfParserProcessor } from '../../infrastructure/processors/pdf-parser.processor';
import { TextChunkerProcessor } from '../../infrastructure/processors/text-chunker.processor';

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);

  constructor(
    @InjectRepository(Document)
    private readonly documentRepository: EntityRepository<Document>,
    @InjectRepository(DocumentChunk)
    private readonly documentChunkRepository: EntityRepository<DocumentChunk>,
    private readonly pdfParser: PdfParserProcessor,
    private readonly textChunker: TextChunkerProcessor,
    private readonly geminiProcessor: GeminiProcessor,
    private readonly graphProcessor: GraphProcessor,
  ) {}

  /**
   * Orchestrates the document parsing, chunking, embedding, graph extraction, and persistence workflow
   */
  async ingestFile(
    fileBuffer: Buffer,
    fileName: string,
    mimeType: string,
  ): Promise<Document> {
    // 1. Extract Text
    let textContent = '';
    if (mimeType === 'application/pdf') {
      textContent = await this.pdfParser.parse(fileBuffer);
    } else {
      textContent = fileBuffer.toString('utf-8');
    }

    if (!textContent.trim()) {
      throw new Error('Document is empty or text could not be extracted.');
    }

    // 2. Save Document metadata
    const document = this.documentRepository.create({
      name: fileName,
      url: `uploads/${fileName}`,
    });
    const em = this.documentRepository.getEntityManager();
    em.persist(document);
    await em.flush();

    // 3. Chunk the text
    const chunks = await this.textChunker.chunkText(textContent, 1000, 200);

    // 4. Generate Embeddings & Save Chunks & Extract Graph Facts
    const chunkEntities: DocumentChunk[] = [];
    for (let i = 0; i < chunks.length; i++) {
      const chunkText = chunks[i];

      // Generate embedding using infrastructure processor
      const embedding = await this.geminiProcessor.generateEmbedding(chunkText);

      const documentChunk = this.documentChunkRepository.create({
        document,
        content: chunkText,
        embedding,
        metadata: { index: i, fileName },
      });
      chunkEntities.push(documentChunk);

      // Trigger Knowledge Graph Extraction
      await this.graphProcessor.extractAndSaveGraph(chunkText);
    }

    const chunkEm = this.documentChunkRepository.getEntityManager();
    chunkEm.persist(chunkEntities);
    await chunkEm.flush();

    return document;
  }
}
