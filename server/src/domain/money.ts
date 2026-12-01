import Decimal from 'decimal.js';
import { CURRENCIES, type Currency, type Money } from '../../../shared/api';
import { AppError } from '../errors';

const PLAIN_DECIMAL = /^-?\d+(\.\d+)?$/;

/** Parses a model-extracted amount; anything but a plain decimal means the read was unreliable. */
export function parseAmount(value: string): Decimal {
  if (!PLAIN_DECIMAL.test(value)) {
    throw new AppError('UNREADABLE_PDF', 'The invoice amounts could not be read reliably.');
  }
  return new Decimal(value);
}

/** Source amount kept exactly as extracted; other currencies converted and rounded half-up to 2 dp. */
export function toMoney(
  amount: string,
  source: Currency,
  rates: Partial<Record<Currency, number>>,
): Money {
  const value = parseAmount(amount);
  const money = {} as Money;
  for (const currency of CURRENCIES) {
    if (currency === source) {
      money[currency] = amount;
      continue;
    }
    const rate = rates[currency];
    if (rate === undefined) throw new Error(`Missing ${source}->${currency} rate`);
    money[currency] = value.times(rate).toFixed(2, Decimal.ROUND_HALF_UP);
  }
  return money;
}

/** At least 2 dp for display, but never drops extracted sub-cent digits. */
function formatSum(sum: Decimal): string {
  return sum.toFixed(Math.max(2, sum.decimalPlaces()));
}

export interface TotalResult {
  total: string;
  totalSource: 'stated' | 'computed';
  totalMismatch?: { statedTotal: string; sumOfItems: string };
}

/** Prefers the printed total; falls back to the item sum when it is blank or zero. */
export function resolveTotal(itemAmounts: string[], statedTotal: string | null): TotalResult {
  const sum = itemAmounts.reduce((acc, a) => acc.plus(parseAmount(a)), new Decimal(0));
  // Invoices like "Balance Due $ -" may come back as "-" or "" instead of null.
  const printed = statedTotal === null || /^-?$/.test(statedTotal.trim()) ? null : statedTotal;
  const stated = printed === null ? null : parseAmount(printed);

  if (stated === null || stated.lte(0)) {
    return { total: formatSum(sum), totalSource: 'computed' };
  }
  const result: TotalResult = { total: printed!, totalSource: 'stated' };
  if (stated.minus(sum).abs().gt(0.01)) {
    result.totalMismatch = { statedTotal: printed!, sumOfItems: formatSum(sum) };
  }
  return result;
}
