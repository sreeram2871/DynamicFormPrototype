import { useEffect, useRef, useState } from 'react'
import { getAttachmentFile } from '../api/formApi'
import { MAX_ATTACHMENTS, validateAttachment } from '../types/attachment'
import type { PendingAttachment, SavedAttachment } from '../types/attachment'

interface Props {
  disabled: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  saved: SavedAttachment[]
  pending: PendingAttachment[]
  removed: number[]
  onPendingChange: (items: PendingAttachment[]) => void
  onRemovedChange: (ids: number[]) => void
}

export function AttachmentPanel({ disabled, open, onOpenChange, saved, pending, removed, onPendingChange, onRemovedChange }: Props) {
  const [error, setError] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [replacement, setReplacement] = useState<{ savedId?: number; clientId?: string } | null>(null)
  const [preview, setPreview] = useState<{ url?: string; text?: string; name: string; type: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const active = useRef<AbortController | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const previewDialog = useRef<HTMLDialogElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const visible = saved.filter(a => !removed.includes(a.id) && !pending.some(p => p.replacesId === a.id))
  const count = visible.length + pending.length
  const selectionError = validateSelection(selectedFiles)
  const canAddFiles = !disabled && selectedFiles.length > 0 && !selectionError
  useEffect(() => {
    if (!open) return
    const element = dialog.current
    element?.showModal()
    return () => { if (element?.open) element.close() }
  }, [open])
  useEffect(() => {
    if (!preview) return
    const element = previewDialog.current
    element?.showModal()
    return () => {
      if (element?.open) element.close()
      if (preview.url) URL.revokeObjectURL(preview.url)
    }
  }, [preview])
  useEffect(() => () => active.current?.abort(), [])

  function startReplace(savedId?: number, clientId?: string) {
    setError('')
    setSelectedFiles([])
    setReplacement({ savedId, clientId })
    onOpenChange(true)
  }

  function validateSelection(files: File[]): string | null {
    if (!files.length) return null
    const validation = files.map(validateAttachment).find(Boolean)
    if (validation) return validation
    if (replacement && files.length !== 1) return 'Select one replacement file.'
    if (count + files.length - (replacement ? 1 : 0) > MAX_ATTACHMENTS)
      return 'Maximum five attachments per record.'
    return null
  }

  function selectFiles(files: File[]) {
    if (!files.length || disabled) return
    const validation = validateSelection(files)
    if (validation) { setError(validation); return }
    const additions = files.map(file => ({ clientId: crypto.randomUUID(), file }))
    if (replacement?.clientId) {
      onPendingChange(pending.map(p => p.clientId === replacement.clientId
        ? { ...additions[0], replacesId: p.replacesId } : p))
    } else if (replacement?.savedId !== undefined) {
      onPendingChange([...pending, { ...additions[0], replacesId: replacement.savedId }])
    } else onPendingChange([...pending, ...additions])
    closePicker()
  }

  function closePicker() { onOpenChange(false); setReplacement(null); setSelectedFiles([]); setError('') }

  async function access(name: string, file: File | undefined, id: number | undefined, download: boolean) {
    if (active.current) return
    setError('')
    setBusy(true)
    const controller = new AbortController()
    active.current = controller
    try {
      const blob = file ?? await getAttachmentFile(id!, download, controller.signal)
      if (controller.signal.aborted) return
      const header = new Uint8Array(await blob.slice(0, 8).arrayBuffer())
      const pdf = blob.type === 'application/pdf' && new TextDecoder().decode(header.slice(0, 5)) === '%PDF-'
      const png = blob.type === 'image/png' && header.length === 8 && [137,80,78,71,13,10,26,10].every((v,i) => header[i] === v)
      const jpeg = blob.type === 'image/jpeg' && header[0] === 255 && header[1] === 216 && header[2] === 255
      const text = blob.type === 'text/plain'
      if (controller.signal.aborted) return
      if (!download && text) {
        const content = await blob.slice(0, 256 * 1024).text()
        if (!controller.signal.aborted) setPreview({ text: content + (blob.size > 256 * 1024 ? '\n[Preview truncated]' : ''), name, type: blob.type })
        return
      }
      if (!download && (pdf || png || jpeg)) {
        setPreview({ url: URL.createObjectURL(blob), name, type: blob.type })
        return
      }
      const url = URL.createObjectURL(new Blob([blob], { type: 'application/octet-stream' }))
      const link = document.createElement('a')
      link.href = url
      link.download = name
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Unable to open file.')
    } finally {
      if (active.current === controller) { active.current = null; setBusy(false) }
    }
  }

  return <>
    <header className="form-header">
      <h1>Dynamic Form</h1>
      <button type="button" className="file-upload-button" aria-haspopup="dialog" disabled={disabled || open || count >= MAX_ATTACHMENTS}
        onClick={() => { setReplacement(null); setSelectedFiles([]); setError(''); onOpenChange(true) }}>+ Upload File</button>
    </header>
    <section aria-label="Attachments">
      <h2>Attachments ({count})</h2>
      {count === 0 && <p className="muted">No attachments selected.</p>}
      {visible.map(a => <div className="upload-selected" key={a.id}>
        <div><strong>{a.fileName}</strong><p className="muted">{a.fileSizeBytes.toLocaleString()} bytes · Saved</p></div>
        <div>
          <button type="button" disabled={busy || disabled} onClick={() => void access(a.fileName, undefined, a.id, false)}>View</button>
          <button type="button" disabled={busy || disabled} onClick={() => void access(a.fileName, undefined, a.id, true)}>Download</button>
          <button type="button" disabled={disabled || open} onClick={() => startReplace(a.id)}>Change</button>
          <button type="button" disabled={disabled || open} onClick={() => onRemovedChange([...removed, a.id])}>Remove</button>
        </div>
      </div>)}
      {pending.map(p => <div className="upload-selected" key={p.clientId}>
        <div><strong>{p.file.name}</strong><p className="muted">{p.file.size.toLocaleString()} bytes · Pending save</p></div>
        <div>
          <button type="button" disabled={busy || disabled} onClick={() => void access(p.file.name, p.file, undefined, false)}>View</button>
          <button type="button" disabled={busy || disabled} onClick={() => void access(p.file.name, p.file, undefined, true)}>Download</button>
          <button type="button" disabled={disabled || open} onClick={() => startReplace(undefined, p.clientId)}>Change</button>
          <button type="button" disabled={disabled || open} onClick={() => {
            if (p.replacesId !== undefined) onRemovedChange([...removed, p.replacesId])
            onPendingChange(pending.filter(x => x.clientId !== p.clientId))
          }}>Remove</button>
        </div>
      </div>)}
      {removed.length > 0 && <p className="muted">Removed attachments are deleted on successful save.</p>}
      {error && !open && <p className="notice error" role="alert">{error}</p>}
      {busy && <p role="status">Retrieving attachment…</p>}
    </section>
    {open && <dialog ref={dialog} className="component-popup file-upload-popup" aria-label="Select attachments" onCancel={e => { e.preventDefault(); closePicker() }}>
      <form onSubmit={e => { e.preventDefault(); selectFiles(selectedFiles) }}>
        <h2>{replacement ? 'Change attachment' : 'Select attachments'}</h2>
        <label htmlFor="attachment-picker">Choose files (50 MiB each)</label>
        <input id="attachment-picker" ref={picker} type="file" multiple={!replacement} disabled={disabled} aria-invalid={!!selectionError} onChange={e => { setSelectedFiles(Array.from(e.currentTarget.files ?? [])); setError('') }} />
        {(selectionError || error) && <p role="alert" className="notice error">{selectionError || error}</p>}
        <div className="popup-actions"><button type="button" onClick={closePicker}>Cancel</button><button type="submit" disabled={!canAddFiles}>Add to form</button></div>
      </form>
    </dialog>}
    {preview && <dialog ref={previewDialog} className="component-popup" aria-label={preview.name} onCancel={e => { e.preventDefault(); setPreview(null) }} style={{ width: 'min(90vw, 900px)' }}>
      <div className="form-header"><strong>{preview.name}</strong><button type="button" onClick={() => setPreview(null)}>Close preview</button></div>
      {preview.text !== undefined ? <pre style={{ whiteSpace: 'pre-wrap', maxHeight: '70vh', overflow: 'auto' }}>{preview.text}</pre>
        : preview.type.startsWith('image/') ? <img src={preview.url} alt={preview.name} style={{ maxWidth: '100%', maxHeight: '70vh' }} />
        : <iframe title={preview.name} src={preview.url} style={{ width: '100%', height: '70vh', border: 0 }} />}
    </dialog>}
  </>
}
