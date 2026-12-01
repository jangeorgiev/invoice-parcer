// API contract shared by server and web.
export const CURRENCIES = ['USD', 'EUR', 'GBP'] as const;
export type Currency = (typeof CURRENCIES)[number];
export type Money = Record<Currency, string>;

export interface LineItem {
  description: string;
  amounts: Money;
  kind: 'item' | 'adjustment';
}

export interface ParseResponse {
  sourceCurrency: Currency;
  currencyEvidence: string;
  lineItems: LineItem[];
  total: Money;
  totalSource: 'stated' | 'computed';
  totalMismatch?: { statedTotal: string; sumOfItems: string };
  rates: {
    base: Currency;
    date: string;
    provider: 'Frankfurter';
    values: Partial<Record<Currency, number>>;
  };
}

export type ErrorCode =
  | 'NOT_PDF'
  | 'FILE_TOO_LARGE'
  | 'NO_FILE'
  | 'UNREADABLE_PDF'
  | 'NOT_AN_INVOICE'
  | 'PDF_TOO_MANY_PAGES'
  | 'CURRENCY_UNIDENTIFIED'
  | 'CURRENCY_UNSUPPORTED'
  | 'AI_UNAVAILABLE'
  | 'RATES_UNAVAILABLE'
  | 'FORBIDDEN_ORIGIN'
  | 'INTERNAL';

export interface ErrorResponse {
  error: { code: ErrorCode; message: string };
}

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
