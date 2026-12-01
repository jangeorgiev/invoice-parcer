import { CURRENCIES, type Currency } from '../../../shared/api';
import { AppError } from '../errors';

/** Turns the model's currency code into a supported Currency, or rejects the invoice. */
export function resolveCurrency(code: string | null): Currency {
  const normalised = code?.trim().toUpperCase();
  if (!normalised) {
    throw new AppError(
      'CURRENCY_UNIDENTIFIED',
      'Could not identify the invoice currency. The invoice must use USD, EUR, or GBP.',
    );
  }
  if (!(CURRENCIES as readonly string[]).includes(normalised)) {
    throw new AppError(
      'CURRENCY_UNSUPPORTED',
      `This invoice is in ${normalised}. Only USD, EUR and GBP are supported.`,
    );
  }
  return normalised as Currency;
}
