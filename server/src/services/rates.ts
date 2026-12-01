import { CURRENCIES, type Currency } from '../../../shared/api';
import { AppError } from '../errors';

export interface Rates {
  base: Currency;
  date: string;
  values: Partial<Record<Currency, number>>;
}

export type GetRates = (base: Currency) => Promise<Rates>;

const FRANKFURTER_URL = 'https://api.frankfurter.dev/v1/latest';
const UNAVAILABLE = 'Could not fetch live exchange rates, try again.';

/** Live ECB rates from Frankfurter, cached per base currency (they change once per working day). */
export function createRatesService(
  opts: { fetchFn?: typeof fetch; ttlMs?: number; now?: () => number } = {},
): GetRates {
  const { fetchFn = fetch, ttlMs = 3_600_000, now = Date.now } = opts;
  const cache = new Map<Currency, { rates: Rates; expiresAt: number }>();

  return async (base) => {
    const cached = cache.get(base);
    if (cached && now() < cached.expiresAt) return cached.rates;

    const symbols = CURRENCIES.filter((c) => c !== base);
    const url = `${FRANKFURTER_URL}?base=${base}&symbols=${symbols.join(',')}`;

    let body: { date?: string; rates?: Record<string, number> };
    try {
      const res = await fetchFn(url, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`Frankfurter responded ${res.status}`);
      body = await res.json();
    } catch (err) {
      console.error('Rates fetch failed:', err);
      throw new AppError('RATES_UNAVAILABLE', UNAVAILABLE);
    }

    const values: Rates['values'] = {};
    for (const symbol of symbols) {
      const rate = body.rates?.[symbol];
      if (typeof rate !== 'number') throw new AppError('RATES_UNAVAILABLE', UNAVAILABLE);
      values[symbol] = rate;
    }

    const rates: Rates = { base, date: body.date ?? '', values };
    cache.set(base, { rates, expiresAt: now() + ttlMs });
    return rates;
  };
}
