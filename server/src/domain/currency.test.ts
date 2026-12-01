import { describe, expect, it } from 'vitest';
import { resolveCurrency } from './currency';

const F15 = 'Could not identify the invoice currency. The invoice must use USD, EUR, or GBP.';

function errorOf(fn: () => unknown) {
  try {
    fn();
  } catch (err) {
    return err as { code: string; message: string };
  }
  throw new Error('expected a throw');
}

describe('resolveCurrency', () => {
  it.each([null, '', '  '])('rejects a missing code (%j) as unidentified', (code) => {
    expect(errorOf(() => resolveCurrency(code))).toMatchObject({
      code: 'CURRENCY_UNIDENTIFIED',
      message: F15,
    });
  });

  it('rejects a currency outside USD/EUR/GBP and names it', () => {
    expect(errorOf(() => resolveCurrency('JPY'))).toMatchObject({
      code: 'CURRENCY_UNSUPPORTED',
      message: 'This invoice is in JPY. Only USD, EUR and GBP are supported.',
    });
  });

  it('normalises case and whitespace', () => {
    expect(resolveCurrency(' usd')).toBe('USD');
  });

  it.each(['USD', 'EUR', 'GBP'])('accepts %s', (code) => {
    expect(resolveCurrency(code)).toBe(code);
  });
});
