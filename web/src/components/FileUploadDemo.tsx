import { useEffect, useRef, useState } from 'react'
import { ApiError, uploadFile } from '../api/formApi'

type Notice = { kind: 'success' | 'error'; text: string }

export function FileUploadDemo() {
  const [file, setFile] = useState<File | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState(false)
  const active = useRef<AbortController | null>(null)

  useEffect(() => () => active.current?.abort(), [])

  /** Uploads independently of the dynamic form and reports only the user-facing outcome. */
  async function handleUpload() {
    if (!file || active.current) return
    if (file.size === 0) {
      setNotice({ kind: 'error', text: 'Please select a nonempty file.' })
      return
    }

    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setNotice(null)
    try {
      const response = await uploadFile(file, 'multipart', controller.signal)
      if (controller.signal.aborted) {
        setNotice({ kind: 'error', text: 'Upload cancelled.' })
      } else if (!response.success || response.fileSizeBytes !== file.size) {
        setNotice({ kind: 'error', text: 'File upload failed. Please try again.' })
      } else {
        setNotice({ kind: 'success', text: 'File uploaded successfully.' })
      }
    } catch (error) {
      const text = controller.signal.aborted ? 'Upload cancelled.' :
        error instanceof ApiError && error.status === 413 ? 'The selected file is too large.' :
        'File upload failed. Please try again.'
      setNotice({ kind: 'error', text })
    } finally {
      if (active.current === controller) {
        active.current = null
        setBusy(false)
      }
    }
  }

  return (
    <section className="file-upload-demo" aria-labelledby="file-upload-heading">
      <h2 id="file-upload-heading">File Upload</h2>
      <div className="field">
        <label htmlFor="upload-file">Select file</label>
        <input id="upload-file" type="file" disabled={busy} onChange={event => {
          setFile(event.target.files?.[0] ?? null)
          setNotice(null)
        }} />
      </div>
      <div className="grid-actions">
        <button className="file-upload-button" type="button" disabled={!file || busy}
          onClick={() => void handleUpload()}>{busy ? 'Uploading…' : 'Upload'}</button>
        {busy && <button type="button" onClick={() => active.current?.abort()}>Cancel</button>}
      </div>
      {notice && (
        <p className={`notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.text}
        </p>
      )}
    </section>
  )
}
