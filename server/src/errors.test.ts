import { describe, expect, it } from 'vitest';
import { AppError } from './errors';

describe('AppError', () => {
  it('derives HTTP status from the error code', () => {
    expect(new AppError('CURRENCY_UNSUPPORTED', 'x').status).toBe(422);
    expect(new AppError('FILE_TOO_LARGE', 'x').status).toBe(413);
    expect(new AppError('AI_UNAVAILABLE', 'x').status).toBe(502);
    expect(new AppError('NOT_PDF', 'x').status).toBe(400);
  });

  it('keeps the code and message', () => {
    const err = new AppError('NO_FILE', 'No file uploaded.');
    expect(err.code).toBe('NO_FILE');
    expect(err.message).toBe('No file uploaded.');
    expect(err).toBeInstanceOf(Error);
  });
});
