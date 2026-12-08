import { Injectable } from '@nestjs/common';
import * as _pdfParse from 'pdf-parse';

const pdfParse = (_pdfParse as any).default || _pdfParse;

@Injectable()
export class PdfParserProcessor {
  async parse(fileBuffer: Buffer): Promise<string> {
    const parsedPdf = await pdfParse(fileBuffer);
    return parsedPdf.text || '';
  }
}

