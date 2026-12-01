import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { AppError } from './errors';
import type { GetRates } from './services/rates';
import type { ExtractInvoice } from './services/extraction/extractInvoice';
import type { Extraction } from './services/extraction/schema';

const pdf = Buffer.from('%PDF-1.7\nfake invoice');

function extraction(code: string | null): Extraction {
  return {
    isInvoice: true,
    currency: { code, evidence: code ? `'${code}' in the totals` : null },
    lineItems: [
      { description: 'Consulting', amount: '100.00', kind: 'item' },
      { description: 'Discount', amount: '-10.00', kind: 'adjustment' },
    ],
    statedTotal: '90.00',
  };
}

const okRates: GetRates = async (base) => ({ base, date: '2026-11-30', values: { USD: 1.1, GBP: 0.9 } });

function appWith(deps: { extractInvoice?: ExtractInvoice; getRates?: GetRates } = {}) {
  return createApp({
    extractInvoice: deps.extractInvoice ?? (async () => extraction('EUR')),
    getRates: deps.getRates ?? okRates,
  }).callback();
}

function upload(app: ReturnType<typeof appWith>, buffer = pdf, contentType = 'application/pdf') {
  return request(app).post('/api/parse').attach('file', buffer, { filename: 'invoice.pdf', contentType });
}

describe('POST /api/parse', () => {
  it('returns line items and totals in all three currencies', async () => {
    const res = await upload(appWith());
    expect(res.status).toBe(200);
    expect(res.body.sourceCurrency).toBe('EUR');
    expect(res.body.currencyEvidence).toBe("'EUR' in the totals");
    expect(res.body.total.EUR).toBe('90.00');
    expect(res.body.total.USD).toBe('99.00');
    expect(res.body.lineItems[1].amounts.GBP).toBe('-9.00');
    expect(res.body.rates.provider).toBe('Frankfurter');
  });

  it('rejects an invoice with no identifiable currency', async () => {
    const res = await upload(appWith({ extractInvoice: async () => extraction(null) }));
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('CURRENCY_UNIDENTIFIED');
  });

  it('rejects an unsupported currency', async () => {
    const res = await upload(appWith({ extractInvoice: async () => extraction('JPY') }));
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('CURRENCY_UNSUPPORTED');
  });

  it('rejects a text file', async () => {
    const res = await upload(appWith(), Buffer.from('hello'), 'text/plain');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NOT_PDF');
  });

  it('rejects a request with no file', async () => {
    const res = await request(appWith()).post('/api/parse');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NO_FILE');
  });

  it('rejects a file over 10 MB', async () => {
    const big = Buffer.concat([pdf, Buffer.alloc(11 * 1024 * 1024)]);
    const res = await upload(appWith(), big);
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it.each([
    ['an extra text field', (req: request.Test) => req.field('note', 'hi').attach('file', pdf, 'invoice.pdf')],
    ['a second file', (req: request.Test) => req.attach('file', pdf, 'a.pdf').attach('file', pdf, 'b.pdf')],
    ['a wrong field name', (req: request.Test) => req.attach('document', pdf, 'invoice.pdf')],
  ])('rejects %s with 400', async (_label, build) => {
    const res = await build(request(appWith()).post('/api/parse'));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NO_FILE');
  });

  it.each(['http://localhost:5173', 'http://127.0.0.1:3000', 'http://[::1]:3000'])(
    'accepts a local Origin %s',
    async (origin) => {
      const res = await upload(appWith()).set('Origin', origin);
      expect(res.status).toBe(200);
    },
  );

  it.each(['https://evil.example', 'http://localhost.evil.example', 'null'])(
    'refuses a foreign Origin %s with 403',
    async (origin) => {
      let called = false;
      const app = appWith({
        extractInvoice: async () => {
          called = true;
          return extraction('EUR');
        },
      });
      const res = await upload(app).set('Origin', origin);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_ORIGIN');
      expect(called).toBe(false);
    },
  );

  it.each([
    ['AI_UNAVAILABLE', 502],
    ['NOT_AN_INVOICE', 422],
  ] as const)('passes extractor %s through as %i', async (code, status) => {
    const res = await upload(
      appWith({
        extractInvoice: async () => {
          throw new AppError(code, 'nope');
        },
      }),
    );
    expect(res.status).toBe(status);
    expect(res.body.error).toEqual({ code, message: 'nope' });
  });

  it('returns 502 when rates are unavailable', async () => {
    const res = await upload(
      appWith({
        getRates: async () => {
          throw new AppError('RATES_UNAVAILABLE', 'no rates');
        },
      }),
    );
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('RATES_UNAVAILABLE');
  });

  it('hides unexpected errors behind a generic 500', async () => {
    const res = await upload(
      appWith({
        extractInvoice: async () => {
          throw new Error('secret internals');
        },
      }),
    );
    expect(res.status).toBe(500);
    expect(res.body.error).toEqual({
      code: 'INTERNAL',
      message: 'Something went wrong while parsing the invoice.',
    });
  });
});
