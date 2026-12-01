import type { ErrorCode, ErrorResponse, ParseResponse } from '../../shared/api'

const NETWORK_MESSAGE = 'Could not reach the server. Is it running?'

export class ApiError extends Error {
  readonly code: ErrorCode | 'NETWORK'

  constructor(code: ErrorCode | 'NETWORK', message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

export async function parseInvoice(file: File): Promise<ParseResponse> {
  const body = new FormData()
  body.append('file', file)

  let res: Response
  let json: unknown
  try {
    res = await fetch('/api/parse', { method: 'POST', body })
    json = await res.json()
  } catch {
    // Server down, proxy error page, or anything else that isn't our JSON API.
    throw new ApiError('NETWORK', NETWORK_MESSAGE)
  }

  if (res.ok) return json as ParseResponse
  const error = (json as Partial<ErrorResponse>).error
  if (!error) throw new ApiError('NETWORK', NETWORK_MESSAGE)
  throw new ApiError(error.code, error.message)
}
