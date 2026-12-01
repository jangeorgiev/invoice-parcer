import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it, vi } from 'vitest';
import { createInvoiceExtractor } from './extractInvoice';
import type { Extraction } from './schema';

const pdf = Buffer.from('%PDF-1.7 fake');

const extraction: Extraction = {
  isInvoice: true,
  currency: { code: 'EUR', evidence: "'EUR' in column headers" },
  lineItems: [{ description: 'Consulting', amount: '100.00', kind: 'item' }],
  statedTotal: '100.00',
};

function extractorWith(parse: ReturnType<typeof vi.fn>) {
  const client = { messages: { parse } } as unknown as Pick<Anthropic, 'messages'>;
  return createInvoiceExtractor({ client, model: 'test-model' });
}

const reply = (overrides: object = {}) => ({
  stop_reason: 'end_turn',
  parsed_output: extraction,
  ...overrides,
});

const headers = new Headers();

describe('createInvoiceExtractor', () => {
  it('sends the PDF as a base64 document block to the configured model', async () => {
    const parse = vi.fn().mockResolvedValue(reply());
    await expect(extractorWith(parse)(pdf)).resolves.toEqual(extraction);

    const params = parse.mock.calls[0][0];
    expect(params.model).toBe('test-model');
    expect(params.output_config.effort).toBe('low');
    expect(params.messages[0].content[0]).toEqual({
      type: 'document',
      source: { type: 'base64', media_type: 'application/pdf', data: pdf.toString('base64') },
    });
    expect(params.messages[0].content[1].type).toBe('text');
  });

  it.each([
    ['a refusal', reply({ stop_reason: 'refusal' })],
    ['a truncated reply', reply({ stop_reason: 'max_tokens' })],
    ['an unparsed reply', reply({ parsed_output: null })],
    ['no line items', reply({ parsed_output: { ...extraction, lineItems: [] } })],
  ])('maps %s to UNREADABLE_PDF', async (_label, value) => {
    const parse = vi.fn().mockResolvedValue(value);
    await expect(extractorWith(parse)(pdf)).rejects.toMatchObject({ code: 'UNREADABLE_PDF' });
  });

  it('maps isInvoice=false to NOT_AN_INVOICE', async () => {
    const parse = vi.fn().mockResolvedValue(reply({ parsed_output: { ...extraction, isInvoice: false } }));
    await expect(extractorWith(parse)(pdf)).rejects.toMatchObject({ code: 'NOT_AN_INVOICE' });
  });

  it.each([
    ['connection error', new Anthropic.APIConnectionError({ message: 'down' })],
    ['timeout', new Anthropic.APIConnectionTimeoutError()],
    ['rate limit', new Anthropic.RateLimitError(429, undefined, 'slow down', headers)],
    ['server error', new Anthropic.InternalServerError(500, undefined, 'boom', headers)],
  ])('maps a %s to AI_UNAVAILABLE', async (_label, err) => {
    const parse = vi.fn().mockRejectedValue(err);
    await expect(extractorWith(parse)(pdf)).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });
  });

  it('tells the operator to check the API key on an auth failure', async () => {
    const err = new Anthropic.AuthenticationError(401, undefined, 'bad key', headers);
    const parse = vi.fn().mockRejectedValue(err);
    await expect(extractorWith(parse)(pdf)).rejects.toMatchObject({
      code: 'AI_UNAVAILABLE',
      message: expect.stringContaining('ANTHROPIC_API_KEY'),
    });
  });

  it('maps a page-limit rejection to PDF_TOO_MANY_PAGES', async () => {
    const err = new Anthropic.BadRequestError(400, undefined, 'A maximum of 100 PDF pages may be provided.', headers);
    const parse = vi.fn().mockRejectedValue(err);
    await expect(extractorWith(parse)(pdf)).rejects.toMatchObject({ code: 'PDF_TOO_MANY_PAGES' });
  });

  it('maps any other bad request to UNREADABLE_PDF', async () => {
    const err = new Anthropic.BadRequestError(400, undefined, 'Could not process PDF', headers);
    const parse = vi.fn().mockRejectedValue(err);
    await expect(extractorWith(parse)(pdf)).rejects.toMatchObject({ code: 'UNREADABLE_PDF' });
  });

  it('rethrows unknown errors unchanged', async () => {
    const err = new Error('bug');
    const parse = vi.fn().mockRejectedValue(err);
    await expect(extractorWith(parse)(pdf)).rejects.toBe(err);
  });
});
