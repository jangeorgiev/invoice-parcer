import { useRef, useState, type DragEvent } from 'react'

interface Props {
  busy: boolean
  fileName?: string
  onFile: (file: File) => void
}

export function UploadZone({ busy, fileName, onFile }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    // Only one invoice per upload: extra dropped files are ignored.
    const file = event.dataTransfer.files[0]
    if (file && !busy) onFile(file)
  }

  return (
    <div
      className={`upload-zone${dragging ? ' dragging' : ''}${busy ? ' busy' : ''}`}
      onClick={() => !busy && inputRef.current?.click()}
      onDragOver={(event) => {
        event.preventDefault()
        if (!busy) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        disabled={busy}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Reset so picking the same file again still fires onChange.
          event.target.value = ''
          if (file) onFile(file)
        }}
      />
      {busy ? (
        <p>
          <span className="spinner" aria-hidden="true" /> Parsing invoice... this can take up to a minute
        </p>
      ) : (
        <p>
          <strong>Drop an invoice PDF here</strong> or click to browse (max 10 MB)
        </p>
      )}
      {fileName && <p className="file-name">{fileName}</p>}
    </div>
  )
}
