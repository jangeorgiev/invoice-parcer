import type { Currency } from '../../shared/api'

/** en-US money formatting; `exact` shows every extracted decimal instead of rounding to 2. */
export function formatMoney(value: string, currency: Currency, exact = false): string {
  const decimals = value.split('.')[1]?.length ?? 0
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: exact ? Math.max(2, decimals) : 2,
  })
  // Passing the string keeps full precision (no float rounding of long decimals).
  return formatter.format(value as `${number}`)
}
