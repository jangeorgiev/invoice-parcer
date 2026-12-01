import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, parseInvoice } from './api'

const file = new File(['%PDF-1.7'], 'invoice.pdf', { type: 'application/pdf' })

function stubFetch(impl: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(impl))
}

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (err) {
    return err as ApiError
  }
  throw new Error('expected rejection')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('parseInvoice', () => {
  it('returns the parsed body on success', async () => {
    const body = { sourceCurrency: 'USD' }
    stubFetch(async () => Response.json(body))
    await expect(parseInvoice(file)).resolves.toEqual(body)
  })

  it('surfaces the server error code and message', async () => {
    const error = { code: 'CURRENCY_UNSUPPORTED', message: 'This invoice is in JPY.' }
    stubFetch(async () => Response.json({ error }, { status: 422 }))
    const err = await errorOf(parseInvoice(file))
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('CURRENCY_UNSUPPORTED')
    expect(err.message).toBe('This invoice is in JPY.')
  })

  it('maps a rejected fetch to a network error', async () => {
    stubFetch(async () => {
      throw new TypeError('Failed to fetch')
    })
    const err = await errorOf(parseInvoice(file))
    expect(err.code).toBe('NETWORK')
    expect(err.message).toBe('Could not reach the server. Is it running?')
  })

  it('maps a non-JSON error reply to a network error', async () => {
    stubFetch(async () => new Response('<html>Bad Gateway</html>', { status: 502 }))
    const err = await errorOf(parseInvoice(file))
    expect(err.code).toBe('NETWORK')
  })
})
