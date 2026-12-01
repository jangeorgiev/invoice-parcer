import { describe, expect, it } from 'vitest'
import { formatMoney } from './format'

describe('formatMoney', () => {
  it('formats with the currency symbol and 2 decimals', () => {
    expect(formatMoney('19572', 'EUR')).toBe('€19,572.00')
  })

  it('keeps every extracted decimal when exact', () => {
    expect(formatMoney('0.00325', 'USD', true)).toBe('$0.00325')
  })

  it('puts the minus sign before the symbol', () => {
    expect(formatMoney('-9.45', 'GBP')).toBe('-£9.45')
  })
})
