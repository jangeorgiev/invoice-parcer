import { CURRENCIES, type ParseResponse } from '../../../shared/api'
import { formatMoney } from '../format'

export function ResultsTable({ result }: { result: ParseResponse }) {
  const source = result.sourceCurrency

  return (
    <section className="results">
      <div className="badges">
        <span className="badge">
          Invoice currency: {source} (from {result.currencyEvidence})
        </span>
        <span className="badge">
          Live rates - {result.rates.provider} - as of {result.rates.date}
        </span>
      </div>

      <table>
        <thead>
          <tr>
            <th>Description</th>
            {CURRENCIES.map((currency) => (
              <th key={currency} className={currency === source ? 'source' : undefined}>
                {currency} {currency === source ? '(from invoice)' : '(converted)'}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.lineItems.map((item, index) => (
            <tr key={index} className={item.kind === 'adjustment' ? 'adjustment' : undefined}>
              <td>
                {item.description}
                {item.kind === 'adjustment' && <span className="tag">adjustment</span>}
              </td>
              {CURRENCIES.map((currency) => (
                <td key={currency} className={currency === source ? 'amount source' : 'amount'}>
                  {formatMoney(item.amounts[currency], currency, currency === source)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="total">
            <td>Total</td>
            {CURRENCIES.map((currency) => (
              <td key={currency} className={currency === source ? 'amount source' : 'amount'}>
                {formatMoney(result.total[currency], currency, currency === source)}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>

      {result.totalSource === 'computed' && (
        <p className="note">Total computed from line items; the invoice has no usable printed total.</p>
      )}
      {result.totalMismatch && (
        <p className="warning">
          The printed total ({formatMoney(result.totalMismatch.statedTotal, source, true)}) does not match
          the sum of the line items ({formatMoney(result.totalMismatch.sumOfItems, source, true)}). The
          printed total is shown.
        </p>
      )}
    </section>
  )
}
