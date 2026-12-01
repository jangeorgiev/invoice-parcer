import Koa from 'koa';
import serve from 'koa-static';
import { errorMiddleware } from './http/errorMiddleware';
import { createParseRouter } from './routes/parse';
import type { ExtractInvoice } from './services/extraction/extractInvoice';
import type { GetRates } from './services/rates';

export function createApp(deps: { extractInvoice: ExtractInvoice; getRates: GetRates; webDist?: string }): Koa {
  const app = new Koa();
  app.use(errorMiddleware);

  const router = createParseRouter(deps);
  app.use(router.routes());
  app.use(router.allowedMethods());

  if (deps.webDist) app.use(serve(deps.webDist));
  return app;
}
