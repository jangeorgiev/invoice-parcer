import { MAX_UPLOAD_BYTES } from '../../../shared/api';
import { AppError } from '../errors';

const PDF_MAGIC = Buffer.from('%PDF-');

/** Accepts only real PDFs: the mimetype and the file's magic bytes must both agree. */
export function validateUpload(file?: { buffer: Buffer; mimetype: string; size: number }): Buffer {
  if (!file) throw new AppError('NO_FILE', 'No file was uploaded.');
  if (file.size > MAX_UPLOAD_BYTES) throw new AppError('FILE_TOO_LARGE', 'The file is larger than 10 MB.');
  if (file.mimetype !== 'application/pdf' || !file.buffer.subarray(0, 5).equals(PDF_MAGIC)) {
    throw new AppError('NOT_PDF', 'Only PDF files are supported.');
  }
  return file.buffer;
}
