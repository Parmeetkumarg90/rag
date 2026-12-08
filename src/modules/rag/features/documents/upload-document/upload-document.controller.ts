import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { FileInterceptor } from '@nestjs/platform-express';
import { Document } from '../../../domain/document/document.entity';
import { UploadDocumentCommand } from './upload-document.command';

@Controller('rag')
export class UploadDocumentController {
  constructor(private readonly commandBus: CommandBus) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded.');
    }

    const document = await this.commandBus.execute<
      UploadDocumentCommand,
      Document
    >(
      new UploadDocumentCommand(
        file.buffer,
        file.originalname,
        file.mimetype,
      ),
    );

    return {
      message: 'File ingested successfully',
      documentId: document.id.toString(),
      documentUuid: document.uuid,
      fileName: document.name,
    };
  }
}

