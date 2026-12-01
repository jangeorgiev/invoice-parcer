import { z } from 'zod';

/** What the model reports about the PDF: facts only, decisions are made in code. */
export const ExtractionSchema = z.object({
  isInvoice: z.boolean(),
  currency: z.object({
    code: z.string().nullable(),
    evidence: z.string().nullable(),
  }),
  lineItems: z.array(
    z.object({
      description: z.string(),
      amount: z.string(),
      kind: z.enum(['item', 'adjustment']),
    }),
  ),
  statedTotal: z.string().nullable(),
});

export type Extraction = z.infer<typeof ExtractionSchema>;
