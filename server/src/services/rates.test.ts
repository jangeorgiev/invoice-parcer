import { describe, expect, it, vi } from 'vitest';
import { createRatesService } from './rates';

const RATES_COPY = 'Could not fetch live exchange rates, try again.';

function jsonResponse(body: unknown, ok = true) {
  return { ok, status: ok ? 200 : 500, json: async () => body } as Response;
}

const eurBody = { base: 'EUR', date: '2026-11-30', rates: { USD: 1.05, GBP: 0.85 } };

describe('createRatesService', () => {
  it('requests the two other currencies from Frankfurter', async () => {
    const fetchFn = vi.fn(async () => jsonResponse(eurBody));
    const getRates = createRatesService({ fetchFn });

    await expect(getRates('EUR')).resolves.toEqual({
      base: 'EUR',
      date: '2026-11-30',
      values: { USD: 1.05, GBP: 0.85 },
    });
    expect(fetchFn).toHaveBeenCalledWith(
      'https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,GBP',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('caches per base currency until the TTL expires', async () => {
    let time = 0;
    const fetchFn = vi.fn(async () => jsonResponse(eurBody));
    const getRates = createRatesService({ fetchFn, ttlMs: 1000, now: () => time });

    await getRates('EUR');
    time = 999;
    await getRates('EUR');
    expect(fetchFn).toHaveBeenCalledTimes(1);

    time = 1001;
    await getRates('EUR');
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('maps a network failure to RATES_UNAVAILABLE', async () => {
    const getRates = createRatesService({ fetchFn: async () => { throw new TypeError('fetch failed'); } });
    await expect(getRates('USD')).rejects.toMatchObject({ code: 'RATES_UNAVAILABLE', message: RATES_COPY });
  });

  it('maps a non-OK response to RATES_UNAVAILABLE', async () => {
    const getRates = createRatesService({ fetchFn: async () => jsonResponse({}, false) });
    await expect(getRates('USD')).rejects.toMatchObject({ code: 'RATES_UNAVAILABLE', message: RATES_COPY });
  });

  it('rejects a response missing a requested currency', async () => {
    const body = { base: 'EUR', date: '2026-11-30', rates: { USD: 1.05 } };
    const getRates = createRatesService({ fetchFn: async () => jsonResponse(body) });
    await expect(getRates('EUR')).rejects.toMatchObject({ code: 'RATES_UNAVAILABLE' });
  });

  it('does not cache failures', async () => {
    const fetchFn = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(jsonResponse(eurBody));
    const getRates = createRatesService({ fetchFn });

    await expect(getRates('EUR')).rejects.toMatchObject({ code: 'RATES_UNAVAILABLE' });
    await expect(getRates('EUR')).resolves.toMatchObject({ base: 'EUR' });
  });
});
