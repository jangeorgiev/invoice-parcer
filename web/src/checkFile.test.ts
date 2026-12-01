import { describe, expect, it } from 'vitest'
import { MAX_UPLOAD_BYTES } from '../../shared/api'
import { checkFile } from './checkFile'

describe('checkFile', () => {
  it('rejects a non-PDF file', () => {
    const file = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    expect(checkFile(file)).toBe('Only PDF files are supported.')
  })

  it('rejects a PDF over the size limit', () => {
    const file = new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], 'big.pdf', { type: 'application/pdf' })
    expect(checkFile(file)).toBe('The file is larger than 10 MB.')
  })

  it('accepts a small PDF', () => {
    const file = new File(['%PDF-1.7'], 'Invoice.PDF', { type: '' })
    expect(checkFile(file)).toBeNull()
  })
})
