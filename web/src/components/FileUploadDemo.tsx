import { useEffect, useRef, useState } from 'react'
import { ApiError, uploadFile } from '../api/formApi'

const MAX_FILE_BYTES = 50 * 1024 * 1024

interface Props {
  disabled: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}

function validateFile(file: File | null): string {
  if (!file) return ''
  if (file.size === 0) return 'Please select a nonempty file.'
  if (file.size > MAX_FILE_BYTES) return 'The selected file is too large. Maximum file size is 50 MiB.'
  return ''
}

/** Hosts the independent file upload action and reports only user-facing outcomes. */
export function FileUploadDemo({ disabled, open, onOpenChange }: Props) {
  const [success, setSuccess] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!success) return
    const timer = window.setTimeout(() => setSuccess(false), 5000)
    return () => window.clearTimeout(timer)
  }, [success])

  function closePopup() {
    onOpenChange(false)
    // Restore focus once the header action is enabled again.
    window.requestAnimationFrame(() => trigger.current?.focus())
  }

  return (
    <>
      <header className="form-header">
        <h1>Dynamic Form</h1>
        <button ref={trigger} type="button" className="file-upload-button"
          disabled={disabled || open} aria-haspopup="dialog"
          onClick={() => { if (!disabled && !open) { setSuccess(false); onOpenChange(true) } }}>
          <span aria-hidden="true">+</span> Upload File
        </button>
      </header>
      {success && (
        <div className="upload-notification notice success">
          <span aria-hidden="true">✓</span>
          <span role="status">File uploaded successfully.</span>
          <button type="button" aria-label="Dismiss upload notification" onClick={() => setSuccess(false)}>×</button>
        </div>
      )}
      {open && <FileUploadPopup onClose={closePopup} onSuccess={() => { closePopup(); setSuccess(true) }} />}
    </>
  )
}

interface PopupProps {
  onClose: () => void
  onSuccess: () => void
}

/** Uses a native modal, isolated selection and a single cancellable upload request. */
function FileUploadPopup({ onClose, onSuccess }: PopupProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const active = useRef<AbortController | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const validation = validateFile(file)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    return () => {
      const controller = active.current
      active.current = null
      controller?.abort()
      if (element.open) element.close()
    }
  }, [])

  function cancel() {
    const controller = active.current
    active.current = null
    controller?.abort()
    onClose()
  }

  function removeFile() {
    if (active.current) return
    if (input.current) input.current.value = ''
    setFile(null)
    setError('')
    input.current?.focus()
  }

  async function handleUpload() {
    if (!file || validation || active.current) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setError('')
    try {
      const response = await uploadFile(file, 'multipart', controller.signal)
      if (controller.signal.aborted || active.current !== controller) return
      if (!response.success || response.fileSizeBytes !== file.size) {
        setError('File upload failed. Please try again.')
        return
      }
      onSuccess()
    } catch (failure) {
      if (controller.signal.aborted || active.current !== controller) return
      setError(failure instanceof ApiError && failure.status === 413
        ? 'The selected file is too large.'
        : 'File upload failed. Please try again.')
    } finally {
      if (active.current === controller) {
        active.current = null
        setBusy(false)
      }
    }
  }

  return (
    <dialog ref={dialog} className="component-popup file-upload-popup" aria-labelledby="file-upload-title"
      onCancel={event => { event.preventDefault(); cancel() }}>
      <form noValidate onSubmit={event => { event.preventDefault(); void handleUpload() }}>
        <div className="popup-header">
          <h2 id="file-upload-title">Upload File</h2>
          <button type="button" aria-label="Close upload popup" onClick={cancel}>×</button>
        </div>
        <div className="upload-picker">
          <label htmlFor="upload-file">Choose a file to upload</label>
          <p id="upload-limit" className="muted">Maximum file size: 50 MiB</p>
          <input ref={input} id="upload-file" type="file" disabled={busy}
            aria-describedby="upload-limit" aria-invalid={!!validation}
            onChange={event => { setFile(event.target.files?.[0] ?? null); setError('') }} />
        </div>
        {file && (
          <div className="upload-selected">
            <div><strong>{file.name}</strong><p className="muted">{file.size.toLocaleString()} bytes</p></div>
            <button type="button" disabled={busy} onClick={removeFile}>Remove</button>
          </div>
        )}
        {(validation || error) && <p className="notice error" role="alert">{validation || error}</p>}
        {busy && <p role="status">Uploading file…</p>}
        <div className="popup-actions upload-actions">
          <button type="button" onClick={cancel}>Cancel</button>
          <button type="submit" disabled={!file || !!validation || busy}
            aria-busy={busy}>{busy ? 'Uploading…' : error ? 'Retry Upload' : 'Upload'}</button>
        </div>
      </form>
    </dialog>
  )
}
