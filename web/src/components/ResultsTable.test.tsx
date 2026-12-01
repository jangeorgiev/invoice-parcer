import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ParseResponse } from '../../../shared/api'
import { ResultsTable } from './ResultsTable'

const result: ParseResponse = {
  sourceCurrency: 'EUR',
  currencyEvidence: "'EUR' in column headers",
  lineItems: [
    { description: 'Consulting', amounts: { EUR: '100.00', USD: '110.00', GBP: '90.00' }, kind: 'item' },
    { description: 'Discount', amounts: { EUR: '-10.00', USD: '-11.00', GBP: '-9.00' }, kind: 'adjustment' },
  ],
  total: { EUR: '90', USD: '99.00', GBP: '81.00' },
  totalSource: 'computed',
  rates: { base: 'EUR', date: '2026-11-30', provider: 'Frankfurter', values: { USD: 1.1, GBP: 0.9 } },
}

describe('ResultsTable', () => {
  it('labels the source and converted columns', () => {
    render(<ResultsTable result={result} />)
    expect(screen.getByRole('columnheader', { name: 'EUR (from invoice)' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'USD (converted)' })).toBeInTheDocument()
  })

  it('shows the currency evidence and the rates source', () => {
    render(<ResultsTable result={result} />)
    expect(screen.getByText(/Invoice currency: EUR/)).toHaveTextContent("'EUR' in column headers")
    const rates = screen.getByText(/Frankfurter/)
    expect(rates).toHaveTextContent('2026-11-30')
  })

  it('tags adjustment rows', () => {
    render(<ResultsTable result={result} />)
    const row = screen.getByText('Discount').closest('tr')!
    expect(row).toHaveTextContent('adjustment')
    expect(screen.getByText('Consulting').closest('tr')).not.toHaveTextContent('adjustment')
  })

  it('explains a computed total', () => {
    render(<ResultsTable result={result} />)
    expect(screen.getByText(/Total computed from line items/)).toBeInTheDocument()
  })
})
