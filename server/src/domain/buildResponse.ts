import type { Currency, ParseResponse } from '../../../shared/api';
import type { Rates } from '../services/rates';
import type { Extraction } from '../services/extraction/schema';
import { resolveTotal, toMoney } from './money';

/** Assembles the API response: every amount in all three currencies, plus the total and rates used. */
export function buildResponse(extraction: Extraction, currency: Currency, rates: Rates): ParseResponse {
  const lineItems = extraction.lineItems.map((item) => ({
    description: item.description,
    amounts: toMoney(item.amount, currency, rates.values),
    kind: item.kind,
  }));
  const { total, totalSource, totalMismatch } = resolveTotal(
    extraction.lineItems.map((item) => item.amount),
    extraction.statedTotal,
  );

  return {
    sourceCurrency: currency,
    currencyEvidence: extraction.currency.evidence ?? 'detected by the model',
    lineItems,
    total: toMoney(total, currency, rates.values),
    totalSource,
    ...(totalMismatch && { totalMismatch }),
    rates: { base: rates.base, date: rates.date, provider: 'Frankfurter', values: rates.values },
  };
}
