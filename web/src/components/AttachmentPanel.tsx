import { useEffect, useRef, useState } from 'react'
import { getAttachmentFile } from '../api/formApi'
import { MAX_ATTACHMENTS, validateAttachment, canPreviewAttachment, formatAttachmentSize } from '../types/attachment'
import type { ReactNode } from 'react'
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
  const [expanded, setExpanded] = useState(true)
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
    setExpanded(true)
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
      const received = file ?? await getAttachmentFile(id!, download, controller.signal)
      const mime = received.type.split(';')[0].trim().toLowerCase()
      const blob = mime === received.type ? received : received.slice(0, received.size, mime)
      if (controller.signal.aborted) return
      if (!download && !canPreviewAttachment(name, blob.type)) {
        setError('Preview is unavailable for this file. Use Download instead.')
        setExpanded(true)
        return
      }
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
      if (!download) {
        setError('Preview is unavailable for this file. Use Download instead.')
        setExpanded(true)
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
    <section className="attachment-panel" aria-labelledby="attachment-heading">
      <h2 id="attachment-heading" className="attachment-heading">
        <button type="button" className="attachment-toggle" aria-expanded={expanded} aria-controls="attachment-list"
          onClick={() => setExpanded(value => !value)}>
          <AttachmentIcon name="clip" />
          <span>Attachments</span>
          <span className="attachment-count">{count} / {MAX_ATTACHMENTS} files</span>
          {!expanded && <span className="attachment-summary">{visible.length} saved{pending.length > 0 ? ` · ${pending.length} pending` : ''}</span>}
          <span className="attachment-chevron"><AttachmentIcon name={expanded ? 'up' : 'down'} /></span>
        </button>
      </h2>
      <div id="attachment-list" hidden={!expanded}>
        {count === 0 && <p className="attachment-empty">No attachments selected.</p>}
        {count > 0 && <ul className="attachment-list">
          {visible.map(a => <AttachmentRow key={a.id} name={a.fileName} bytes={a.fileSizeBytes} type={a.contentType}
            status="Saved" previewable={canPreviewAttachment(a.fileName, a.contentType)}
            accessDisabled={busy || disabled || open} editDisabled={disabled || open}
            onView={() => void access(a.fileName, undefined, a.id, false)}
            onDownload={() => void access(a.fileName, undefined, a.id, true)}
            onChange={() => startReplace(a.id)} onRemove={() => onRemovedChange([...removed, a.id])} />)}
          {pending.map(p => <AttachmentRow key={p.clientId} name={p.file.name} bytes={p.file.size} type={p.file.type}
            status={p.replacesId !== undefined ? 'Replacement' : 'Pending save'}
            replaces={saved.find(a => a.id === p.replacesId)?.fileName}
            previewable={canPreviewAttachment(p.file.name, p.file.type)}
            accessDisabled={busy || disabled || open} editDisabled={disabled || open}
            onView={() => void access(p.file.name, p.file, undefined, false)}
            onDownload={() => void access(p.file.name, p.file, undefined, true)}
            onChange={() => startReplace(undefined, p.clientId)} onRemove={() => {
              if (p.replacesId !== undefined) onRemovedChange([...removed, p.replacesId])
              onPendingChange(pending.filter(x => x.clientId !== p.clientId))
            }} />)}
        </ul>}
        <p className="attachment-limit"><AttachmentIcon name="info" /> Maximum {MAX_ATTACHMENTS} attachments · 50 MiB per file</p>
      </div>
      {removed.length > 0 && <p className="attachment-removal-note">Removed attachments are deleted on successful save.</p>}
      {error && !open && <p className="notice error" role="alert">{error}</p>}
      {busy && <p className="attachment-removal-note" role="status">Retrieving attachment…</p>}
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

type IconName = 'clip' | 'up' | 'down' | 'info' | 'eye' | 'download' | 'change' | 'remove' | 'pdf' | 'sheet' | 'image' | 'file' | 'check'

/** Small inline icons avoid adding a dependency to the prototype. */
function AttachmentIcon({ name }: { name: IconName }) {
  const paths: Record<IconName, ReactNode> = {
    clip: <path d="M20 11.5l-8.5 8.5a6 6 0 0 1-8.5-8.5l9-9a4 4 0 0 1 5.7 5.7l-9 9a2 2 0 0 1-2.8-2.8l8.5-8.5"/>,
    up: <path d="m6 15 6-6 6 6"/>, down: <path d="m6 9 6 6 6-6"/>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
    eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
    download: <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>,
    change: <path d="M20 7v5h-5M4 17v-5h5M5.5 8a7 7 0 0 1 12-2L20 9M4 15l2.5 3a7 7 0 0 0 12-2"/>,
    remove: <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>,
    pdf: <><path d="M6 2h8l4 4v16H6zM14 2v5h4M9 12h6m-6 4h6"/></>,
    sheet: <><path d="M5 3h10l4 4v14H5zM15 3v5h4M8 11h8v7H8zM8 14.5h8m-4-3.5v7"/></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 4 4 4-5 5 6"/></>,
    file: <path d="M6 2h8l4 4v16H6zM14 2v5h4"/>,
    check: <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

interface AttachmentRowProps {
  name: string
  bytes: number
  type: string
  status: 'Saved' | 'Pending save' | 'Replacement'
  replaces?: string
  previewable: boolean
  accessDisabled: boolean
  editDisabled: boolean
  onView: () => void
  onDownload: () => void
  onChange: () => void
  onRemove: () => void
}

function AttachmentRow({ name, bytes, type, status, replaces, previewable, accessDisabled, editDisabled, onView, onDownload, onChange, onRemove }: AttachmentRowProps) {
  const extension = name.split('.').pop()?.toLowerCase()
  const kind = type === 'application/pdf' || extension === 'pdf' ? 'pdf'
    : ['xls', 'xlsx', 'csv'].includes(extension ?? '') ? 'sheet'
    : type.startsWith('image/') || ['jpg', 'jpeg', 'png'].includes(extension ?? '') ? 'image' : 'file'
  const actions = [
    { name: 'View', icon: 'eye', handler: onView, disabled: accessDisabled || !previewable },
    { name: 'Download', icon: 'download', handler: onDownload, disabled: accessDisabled },
    { name: 'Change', icon: 'change', handler: onChange, disabled: editDisabled },
    { name: 'Remove', icon: 'remove', handler: onRemove, disabled: editDisabled },
  ] as const
  return <li className="attachment-row">
    <span className={`attachment-file-icon attachment-kind-${kind}`}><AttachmentIcon name={kind} /></span>
    <div className="attachment-file-details">
      <strong className="attachment-filename" title={name}>{name}</strong>
      <div className="attachment-meta">
        <span title={`${bytes.toLocaleString()} bytes`}>{formatAttachmentSize(bytes)}</span>
        <span className={`attachment-status attachment-status-${status === 'Saved' ? 'saved' : status === 'Replacement' ? 'replacement' : 'pending'}`}>
          {status === 'Saved' && <AttachmentIcon name="check" />}{status}
        </span>
      </div>
      {replaces && <span className="attachment-replaces">Replaces {replaces}</span>}
    </div>
    <div className="attachment-actions" role="group" aria-label={`Actions for ${name}`}>
      {actions.map(action => <button key={action.name} type="button" className={`attachment-action attachment-action-${action.name.toLowerCase()}`}
        aria-label={action.name === 'View' && !previewable ? `Preview unavailable for ${name}` : `${action.name} ${name}`}
        title={action.name === 'View' && !previewable ? 'Preview not supported; use Download' : action.name}
        disabled={action.disabled} onClick={action.handler}><AttachmentIcon name={action.icon} /><span>{action.name}</span></button>)}
    </div>
  </li>
}
