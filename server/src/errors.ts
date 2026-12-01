import type { ErrorCode } from '../../shared/api';

const STATUS: Record<ErrorCode, number> = {
  NO_FILE: 400,
  NOT_PDF: 400,
  FILE_TOO_LARGE: 413,
  UNREADABLE_PDF: 422,
  NOT_AN_INVOICE: 422,
  PDF_TOO_MANY_PAGES: 422,
  CURRENCY_UNIDENTIFIED: 422,
  CURRENCY_UNSUPPORTED: 422,
  AI_UNAVAILABLE: 502,
  RATES_UNAVAILABLE: 502,
  FORBIDDEN_ORIGIN: 403,
  INTERNAL: 500,
};

/** An expected failure with a user-facing message and an HTTP status. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = STATUS[code];
  }
}
