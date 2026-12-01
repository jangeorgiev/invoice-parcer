import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_BYTES } from '../../../shared/api';
import { validateUpload } from './validateUpload';

const pdfBytes = Buffer.from('%PDF-1.7\n...');

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (err) {
    return (err as { code?: string }).code;
  }
  return undefined;
}

describe('validateUpload', () => {
  it('returns the buffer of a valid PDF', () => {
    const file = { buffer: pdfBytes, mimetype: 'application/pdf', size: pdfBytes.length };
    expect(validateUpload(file)).toBe(pdfBytes);
  });

  it('rejects a missing file', () => {
    expect(codeOf(() => validateUpload(undefined))).toBe('NO_FILE');
  });

  it('rejects non-PDF bytes even with a PDF mimetype', () => {
    const buffer = Buffer.from('hello');
    expect(codeOf(() => validateUpload({ buffer, mimetype: 'application/pdf', size: 5 }))).toBe('NOT_PDF');
  });

  it('rejects PDF bytes with a non-PDF mimetype', () => {
    const file = { buffer: pdfBytes, mimetype: 'text/plain', size: pdfBytes.length };
    expect(codeOf(() => validateUpload(file))).toBe('NOT_PDF');
  });

  it('rejects files over the size limit', () => {
    const file = { buffer: pdfBytes, mimetype: 'application/pdf', size: MAX_UPLOAD_BYTES + 1 };
    expect(codeOf(() => validateUpload(file))).toBe('FILE_TOO_LARGE');
  });
});
