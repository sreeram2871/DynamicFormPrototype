import { useEffect, useRef, useState } from 'react'
import { uploadFile } from '../api/formApi'
import type { FileUploadResult, UploadMode } from '../types/fileUpload'

export function FileUploadDemo() {
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<UploadMode>('multipart')
  const [result, setResult] = useState<FileUploadResult | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useRef<AbortController | null>(null)

  useEffect(() => () => active.current?.abort(), [])

  /** Starts an independent upload; it does not submit or modify the dynamic form. */
  async function handleUpload() {
    if (!file || active.current) return
    if (file.size === 0) {
      setResult(null)
      setMessage('Select a nonempty file.')
      return
    }
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setResult(null)
    setMessage('')
    try {
      const response = await uploadFile(file, mode, controller.signal)
      if (controller.signal.aborted) {
        setMessage('Upload cancelled.')
        return
      }
      setResult(response)
    } catch (error) {
      setMessage(controller.signal.aborted ? 'Upload cancelled.' :
        error instanceof Error ? error.message : 'Upload failed.')
    } finally {
      if (active.current === controller) {
        active.current = null
        setBusy(false)
      }
    }
  }

  return (
    <details className="file-upload-demo">
      <summary>TR-06 — File streaming demonstration</summary>
      <p className="muted">Uses the configured gateway tenant. Files are validated as streams, not stored or imported.</p>
      <div className="field">
        <label htmlFor="upload-mode">Upload encoding</label>
        <select id="upload-mode" value={mode} disabled={busy} onChange={event => {
          setMode(event.target.value === 'raw' ? 'raw' : 'multipart')
          setResult(null)
          setMessage('')
        }}>
          <option value="multipart">Multipart form-data</option>
          <option value="raw">Raw binary</option>
        </select>
        <label htmlFor="upload-file">Select one file</label>
        <input id="upload-file" type="file" disabled={busy} onChange={event => {
          setFile(event.target.files?.[0] ?? null)
          setResult(null)
          setMessage('')
        }} />
        {file && <p className="muted">{file.name} — {file.size.toLocaleString()} bytes</p>}
      </div>
      <div className="grid-actions">
        <button type="button" disabled={!file || busy} onClick={() => void handleUpload()}>Upload through gateway</button>
        <button type="button" disabled={!busy} onClick={() => active.current?.abort()}>Cancel upload</button>
      </div>
      {busy && <p role="status">Uploading and validating stream…</p>}
      {message && <p role="alert" className="notice error">{message}</p>}
      {result && (
        <div className="notice success" role="status">
          <strong>{result.message}</strong>
          <dl>
            <dt>Tenant</dt><dd>{result.tenantId}</dd>
            <dt>Filename</dt><dd>{result.fileName ?? '(raw binary)'}</dd>
            <dt>Received bytes</dt><dd>{result.fileSizeBytes.toLocaleString()}</dd>
            <dt>Size comparison</dt><dd>{file?.size === result.fileSizeBytes ? 'Matches selected file' : 'Mismatch'}</dd>
            <dt>SHA-256 (server)</dt><dd className="upload-hash">{result.sha256}</dd>
            <dt>Correlation ID</dt><dd className="upload-hash">{result.correlationId}</dd>
          </dl>
          <p className="muted">Compare the checksum with an independently calculated local SHA-256.</p>
        </div>
      )}
    </details>
  )
}
