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

  it('does not treat a bad request that merely mentions a page as a page limit', async () => {
    const err = new Anthropic.BadRequestError(400, undefined, 'Could not read page 1 of the document', headers);
    const parse = vi.fn().mockRejectedValue(err);
    await expect(extractorWith(parse)(pdf)).rejects.toMatchObject({ code: 'UNREADABLE_PDF' });
  });

  it('tells the operator to check the model name when it is not found', async () => {
    const err = new Anthropic.NotFoundError(404, undefined, 'model: claude-nope', headers);
    const parse = vi.fn().mockRejectedValue(err);
    await expect(extractorWith(parse)(pdf)).rejects.toMatchObject({
      code: 'AI_UNAVAILABLE',
      message: expect.stringContaining('ANTHROPIC_MODEL'),
    });
  });

  it('rethrows unknown errors unchanged', async () => {
    const err = new Error('bug');
    const parse = vi.fn().mockRejectedValue(err);
    await expect(extractorWith(parse)(pdf)).rejects.toBe(err);
  });
});

// The real SDK client, so its own parse failures surface the way they do in production.
function realClientReplying(text: string, stopReason: string) {
  const fetch = async () =>
    new Response(
      JSON.stringify({
        id: 'msg_test',
        type: 'message',
        role: 'assistant',
        model: 'test-model',
        content: [{ type: 'text', text }],
        stop_reason: stopReason,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  const client = new Anthropic({ apiKey: 'test', fetch, maxRetries: 0 });
  return createInvoiceExtractor({ client, model: 'test-model' });
}

describe('createInvoiceExtractor with the real SDK client', () => {
  it('maps truncated JSON to UNREADABLE_PDF', async () => {
    const extract = realClientReplying('{"isInvoice": true, "curr', 'max_tokens');
    await expect(extract(pdf)).rejects.toMatchObject({ code: 'UNREADABLE_PDF' });
  });

  it('maps a plain-text refusal to UNREADABLE_PDF', async () => {
    const extract = realClientReplying('I cannot help with that.', 'refusal');
    await expect(extract(pdf)).rejects.toMatchObject({ code: 'UNREADABLE_PDF' });
  });

  it('maps JSON that misses the schema to UNREADABLE_PDF', async () => {
    const extract = realClientReplying('{"isInvoice": "maybe"}', 'end_turn');
    await expect(extract(pdf)).rejects.toMatchObject({ code: 'UNREADABLE_PDF' });
  });

  it('returns a valid extraction', async () => {
    const extract = realClientReplying(JSON.stringify(extraction), 'end_turn');
    await expect(extract(pdf)).resolves.toEqual(extraction);
  });
});
