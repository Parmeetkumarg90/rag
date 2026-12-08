export class UploadDocumentCommand {
  constructor(
    public readonly fileBuffer: Buffer,
    public readonly fileName: string,
    public readonly mimeType: string,
  ) {}
}

