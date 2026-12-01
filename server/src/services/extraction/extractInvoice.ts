import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { AppError } from '../../errors';
import { INSTRUCTIONS } from './prompt';
import { ExtractionSchema, type Extraction } from './schema';

export type ExtractInvoice = (pdf: Buffer) => Promise<Extraction>;

const UNREADABLE = 'The PDF could not be read as an invoice. Try a clearer or text-based PDF.';

export function createInvoiceExtractor(opts: {
  client: Pick<Anthropic, 'messages'>;
  model: string;
  effort?: 'low' | 'medium';
}): ExtractInvoice {
  const { client, model, effort = 'low' } = opts;

  return async (pdf) => {
    let response;
    try {
      response = await client.messages.parse({
        model,
        // Thinking can't be disabled and shares this budget, so keep it roomy.
        max_tokens: 16000,
        output_config: { effort, format: zodOutputFormat(ExtractionSchema) },
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'document',
                source: { type: 'base64', media_type: 'application/pdf', data: pdf.toString('base64') },
              },
              { type: 'text', text: INSTRUCTIONS },
            ],
          },
        ],
      });
    } catch (err) {
      throw mapApiError(err);
    }

    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') {
      throw new AppError('UNREADABLE_PDF', UNREADABLE);
    }
    const extraction = response.parsed_output;
    if (!extraction) throw new AppError('UNREADABLE_PDF', UNREADABLE);
    if (!extraction.isInvoice) {
      throw new AppError('NOT_AN_INVOICE', "This PDF doesn't look like an invoice.");
    }
    if (extraction.lineItems.length === 0) {
      throw new AppError('UNREADABLE_PDF', 'No line items could be found in this invoice.');
    }
    return extraction;
  };
}

function mapApiError(err: unknown): unknown {
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    console.error('Anthropic auth failed:', err.message);
    return new AppError('AI_UNAVAILABLE', 'The AI service rejected the request. Check ANTHROPIC_API_KEY on the server.');
  }
  if (
    err instanceof Anthropic.APIConnectionError ||
    err instanceof Anthropic.RateLimitError ||
    err instanceof Anthropic.InternalServerError ||
    err instanceof Anthropic.RequestTimeoutError
  ) {
    console.error('Anthropic unavailable:', err.message);
    return new AppError('AI_UNAVAILABLE', 'The AI service is unavailable right now, try again in a minute.');
  }
  if (err instanceof Anthropic.BadRequestError) {
    console.error('Anthropic rejected the PDF:', err.message);
    if (/\d+\s*(PDF )?pages/i.test(err.message)) {
      return new AppError('PDF_TOO_MANY_PAGES', 'The PDF has too many pages (the limit is 100).');
    }
    return new AppError('UNREADABLE_PDF', 'The PDF could not be read. It may be corrupted or password-protected.');
  }
  if (err instanceof Anthropic.NotFoundError) {
    console.error('Anthropic model not found:', err.message);
    return new AppError('AI_UNAVAILABLE', 'The AI model was not found. Check ANTHROPIC_MODEL on the server.');
  }
  // The SDK throws a bare AnthropicError when the reply isn't valid JSON for the schema.
  // Must come after the APIError checks, since those subclass AnthropicError.
  if (err instanceof Anthropic.AnthropicError && !(err instanceof Anthropic.APIError)) {
    console.error('Model reply did not match the schema:', err.message);
    return new AppError('UNREADABLE_PDF', UNREADABLE);
  }
  return err;
}
