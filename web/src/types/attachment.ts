export interface SavedAttachment {
  id: number
  fileName: string
  fileSizeBytes: number
  contentType: string
}

export interface PendingAttachment {
  clientId: string
  file: File
  replacesId?: number
}

export interface AttachmentChanges {
  add: string[]
  replace: { attachmentId: number; clientId: string }[]
  remove: number[]
}

export const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024
export const MAX_ATTACHMENTS = 5

/** Checks individual file limits before a file enters the attachment draft. */
export function validateAttachment(file: File): string | null {
  if (file.size === 0) return 'Please select a nonempty file.'
  if (file.size > MAX_ATTACHMENT_BYTES) return 'Maximum file size is 50 MiB.'
  return null
}

/** Builds explicit operations so unchanged saved files are never retransmitted. */
export function buildAttachmentChanges(
  pending: PendingAttachment[],
  removed: number[],
): AttachmentChanges {
  return {
    add: pending.filter(p => p.replacesId === undefined).map(p => p.clientId),
    replace: pending.flatMap(p => p.replacesId === undefined ? [] :
      [{ attachmentId: p.replacesId, clientId: p.clientId }]),
    remove: [...new Set(removed)],
  }
}

/** Mirrors the server's preview MIME allowlist. Other formats remain downloadable. */
export function canPreviewAttachment(name: string, contentType: string): boolean {
  const ext = name.split('.').pop()?.toLowerCase()
  const mime = contentType.split(';')[0].trim().toLowerCase()
  return (ext === 'pdf' && mime === 'application/pdf') ||
    ((ext === 'jpg' || ext === 'jpeg') && mime === 'image/jpeg') ||
    (ext === 'png' && mime === 'image/png') ||
    (ext === 'txt' && mime === 'text/plain')
}

/** Binary size units match the existing 50 MiB limit. */
export function formatAttachmentSize(bytes: number): string {
  if (bytes < 1024) return `${bytes.toLocaleString()} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`
}
