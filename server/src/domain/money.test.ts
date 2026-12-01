import { describe, expect, it } from 'vitest';
import { parseAmount, resolveTotal, toMoney } from './money';

describe('toMoney', () => {
  it('keeps the source amount exactly and converts the others to 2 dp', () => {
    expect(toMoney('19572.00', 'EUR', { USD: 1.05, GBP: 0.85 })).toEqual({
      EUR: '19572.00',
      USD: '20550.60',
      GBP: '16636.20',
    });
  });

  it('never rounds the source amount', () => {
    const money = toMoney('0.00325', 'USD', { EUR: 0.9, GBP: 0.8 });
    expect(money.USD).toBe('0.00325');
    expect(money.EUR).toBe('0.00');
  });

  it('rounds half-up', () => {
    expect(toMoney('1.005', 'USD', { EUR: 1, GBP: 1 }).EUR).toBe('1.01');
  });

  it('keeps the sign of negative amounts', () => {
    expect(toMoney('-10.50', 'USD', { EUR: 0.9, GBP: 0.8 }).EUR).toBe('-9.45');
  });
});

describe('parseAmount', () => {
  it.each(['1,234.56', '$5', '', '1.2.3', 'abc'])('rejects %j as unreadable', (value) => {
    expect(() => parseAmount(value)).toThrow(
      expect.objectContaining({ code: 'UNREADABLE_PDF' }),
    );
  });

  it('accepts plain decimals', () => {
    expect(parseAmount('-12.50').toString()).toBe('-12.5');
  });
});

describe('resolveTotal', () => {
  it('computes the total from items when the printed total is missing', () => {
    expect(resolveTotal(['600', '42'], null)).toEqual({ total: '642.00', totalSource: 'computed' });
  });

  it('computes the total from items when the printed total is zero', () => {
    expect(resolveTotal(['600', '42'], '0.00')).toEqual({ total: '642.00', totalSource: 'computed' });
  });

  it.each(['', ' ', '-', ' - '])('treats a blank printed total %j as missing', (blank) => {
    expect(resolveTotal(['600', '42'], blank)).toEqual({ total: '642.00', totalSource: 'computed' });
  });

  it('trims whitespace around the printed total', () => {
    expect(resolveTotal(['10', '15'], ' 25.00 ')).toEqual({ total: '25.00', totalSource: 'stated' });
  });

  it.each(['1,234.00', '$25', 'n/a'])('falls back to the item sum for an unparseable printed total %j', (value) => {
    expect(resolveTotal(['10', '15'], value)).toEqual({ total: '25.00', totalSource: 'computed' });
  });

  it('still rejects an unparseable line item', () => {
    expect(() => resolveTotal(['10', '$15'], '25.00')).toThrow(expect.objectContaining({ code: 'UNREADABLE_PDF' }));
  });

  it('uses the printed total when it matches the items', () => {
    expect(resolveTotal(['10', '15'], '25.00')).toEqual({ total: '25.00', totalSource: 'stated' });
  });

  it('flags a printed total that differs from the items', () => {
    expect(resolveTotal(['10', '15'], '30.00')).toEqual({
      total: '30.00',
      totalSource: 'stated',
      totalMismatch: { statedTotal: '30.00', sumOfItems: '25.00' },
    });
  });

  it('keeps sub-cent precision in the computed total', () => {
    expect(resolveTotal(['0.00325', '0.001'], null)).toEqual({ total: '0.00425', totalSource: 'computed' });
  });

  it('keeps negative items in the computed total', () => {
    expect(resolveTotal(['20', '-5'], null)).toEqual({ total: '15.00', totalSource: 'computed' });
  });
});
