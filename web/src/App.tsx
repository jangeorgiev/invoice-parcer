import { useState } from 'react'
import type { ParseResponse } from '../../shared/api'
import { parseInvoice } from './api'
import { checkFile } from './checkFile'
import { ErrorBanner } from './components/ErrorBanner'
import { ResultsTable } from './components/ResultsTable'
import { UploadZone } from './components/UploadZone'

interface State {
  status: 'idle' | 'loading' | 'done' | 'error'
  result?: ParseResponse
  error?: string
}

export default function App() {
  const [state, setState] = useState<State>({ status: 'idle' })
  const [fileName, setFileName] = useState<string>()

  async function handleFile(file: File) {
    setFileName(file.name)
    const problem = checkFile(file)
    if (problem) {
      setState({ status: 'error', error: problem })
      return
    }
    setState({ status: 'loading' })
    try {
      setState({ status: 'done', result: await parseInvoice(file) })
    } catch (err) {
      setState({ status: 'error', error: err instanceof Error ? err.message : String(err) })
    }
  }

  return (
    <main>
      <h1>Invoice Parser</h1>
      <p className="subtitle">Upload an invoice PDF to see its line items in USD, EUR and GBP.</p>
      <UploadZone busy={state.status === 'loading'} fileName={fileName} onFile={handleFile} />
      {state.error && <ErrorBanner message={state.error} />}
      {state.result && <ResultsTable result={state.result} />}
    </main>
  )
}
