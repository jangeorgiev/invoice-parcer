import type { Middleware } from 'koa';
import { AppError } from '../errors';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Blocks cross-site form posts: browsers always send Origin on POST, curl and other tools don't. */
export const requireLocalOrigin: Middleware = async (ctx, next) => {
  const origin = ctx.get('Origin');
  if (origin && !LOCAL_HOSTS.has(hostnameOf(origin))) {
    throw new AppError('FORBIDDEN_ORIGIN', 'Requests from other sites are not allowed.');
  }
  await next();
};

function hostnameOf(origin: string): string {
  try {
    return new URL(origin).hostname;
  } catch {
    return '';
  }
}
