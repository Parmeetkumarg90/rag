import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UploadService } from './upload.service';

@Controller('rag')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded.');
    }
    const document = await this.uploadService.ingestFile(
      file.buffer,
      file.originalname,
      file.mimetype,
    );
    return {
      message: 'File ingested successfully',
      documentId: document.id.toString(),
      documentUuid: document.uuid,
      fileName: document.name,
    };
  }
}
