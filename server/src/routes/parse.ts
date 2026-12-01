import multer from '@koa/multer';
import Router from '@koa/router';
import { MAX_UPLOAD_BYTES } from '../../../shared/api';
import { buildResponse } from '../domain/buildResponse';
import { resolveCurrency } from '../domain/currency';
import { requireLocalOrigin } from '../http/requireLocalOrigin';
import { validateUpload } from '../http/validateUpload';
import type { ExtractInvoice } from '../services/extraction/extractInvoice';
import type { GetRates } from '../services/rates';

export function createParseRouter(deps: { extractInvoice: ExtractInvoice; getRates: GetRates }): Router {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 0, parts: 1 },
  });
  const router = new Router();

  router.post('/api/parse', requireLocalOrigin, upload.single('file'), async (ctx) => {
    const pdf = validateUpload(ctx.file);
    const extraction = await deps.extractInvoice(pdf);
    const currency = resolveCurrency(extraction.currency.code);
    const rates = await deps.getRates(currency);
    ctx.body = buildResponse(extraction, currency, rates);
  });

  return router;
}
