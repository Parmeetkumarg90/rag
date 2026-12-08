import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { UploadDocumentController } from './upload-document.controller';
import { UploadDocumentHandler } from './upload-document.handler';

@Module({
  imports: [CqrsModule],
  controllers: [UploadDocumentController],
  providers: [UploadDocumentHandler],
})
export class UploadDocumentModule {}

