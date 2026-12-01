import { MAX_UPLOAD_BYTES } from '../../shared/api'

/** Client-side pre-check so obvious mistakes skip the round trip; the server re-checks. */
export function checkFile(file: File): string | null {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf) return 'Only PDF files are supported.'
  if (file.size > MAX_UPLOAD_BYTES) return 'The file is larger than 10 MB.'
  return null
}
