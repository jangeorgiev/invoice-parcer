import type { Middleware } from 'koa';
import type { ErrorResponse } from '../../../shared/api';
import { AppError } from '../errors';

/** Turns every failure into the ErrorResponse shape; unexpected errors never leak details. */
export const errorMiddleware: Middleware = async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    const appError = toAppError(err);
    ctx.status = appError.status;
    ctx.body = { error: { code: appError.code, message: appError.message } } satisfies ErrorResponse;
  }
};

function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  // @koa/multer doesn't re-export MulterError, so match it by shape.
  const multerErr = err as { name?: string; code?: string };
  if (multerErr?.name === 'MulterError') {
    if (multerErr.code === 'LIMIT_FILE_SIZE') return new AppError('FILE_TOO_LARGE', 'The file is larger than 10 MB.');
    return new AppError('NO_FILE', "Upload exactly one PDF in the 'file' field.");
  }
  console.error('Unexpected error:', err);
  return new AppError('INTERNAL', 'Something went wrong while parsing the invoice.');
}
