import assert from 'node:assert/strict'
import test from 'node:test'
import { canPreviewAttachment, formatAttachmentSize, validateAttachment, buildAttachmentChanges, MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS } from '../src/types/attachment.ts'

test('empty files are rejected; exact limit is accepted', () => {
  assert.ok(validateAttachment({ size: 0 }))
  assert.equal(validateAttachment({ size: 1 }), null)
  assert.equal(validateAttachment({ size: MAX_ATTACHMENT_BYTES }), null)
  assert.ok(validateAttachment({ size: MAX_ATTACHMENT_BYTES + 1 }))
  assert.equal(MAX_ATTACHMENTS, 5)
})

test('unchanged saved files never enter attachment operations', () => {
  assert.deepEqual(buildAttachmentChanges([], []), { add: [], replace: [], remove: [] })
})

test('addition, replacement and removal have distinct identifiers', () => {
  const pending = [
    { clientId: 'new-1', file: { name: 'same.pdf' } },
    { clientId: 'new-2', file: { name: 'same.pdf' }, replacesId: 12 },
  ]
  assert.deepEqual(buildAttachmentChanges(pending, [8, 8, 9]), {
    add: ['new-1'],
    replace: [{ attachmentId: 12, clientId: 'new-2' }],
    remove: [8, 9],
  })
})

test('removed draft does not become an upload', () => {
  const pending = [{ clientId: 'a', file: {} }, { clientId: 'b', file: {} }]
  assert.deepEqual(buildAttachmentChanges(pending.filter(x => x.clientId !== 'a'), []),
    { add: ['b'], replace: [], remove: [] })
})

test('preview allowlist excludes unsupported and mismatched file types', () => {
  assert.equal(canPreviewAttachment('sample.pdf', 'application/pdf'), true)
  assert.equal(canPreviewAttachment('sample.JPG', 'image/jpeg'), true)
  assert.equal(canPreviewAttachment('sample.jpeg', 'image/jpeg'), true)
  assert.equal(canPreviewAttachment('sample.png', 'image/png'), true)
  assert.equal(canPreviewAttachment('sample.txt', 'text/plain; charset=utf-8'), true)
  assert.equal(canPreviewAttachment('sample.xlsx', 'application/octet-stream'), false)
  assert.equal(canPreviewAttachment('fake.pdf', 'application/octet-stream'), false)
  assert.equal(canPreviewAttachment('sample.svg', 'image/svg+xml'), false)
})

test('attachment sizes use readable binary units', () => {
  assert.equal(formatAttachmentSize(12), '12 B')
  assert.equal(formatAttachmentSize(1024), '1.0 KiB')
  assert.equal(formatAttachmentSize(52428800), '50.0 MiB')
})
