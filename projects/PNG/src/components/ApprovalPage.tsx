import type { ExtensionContext } from '../contracts'

export default function ApprovalPage({ context, publish }: {
  context: ExtensionContext
  publish: (type: string, detail: Record<string, string>) => void
}) {
  const values = context.formData
  return <>
    <p>Review the current order information.</p>
    <dl className="order-totals">
      <div><dt>Customer name</dt><dd>{values.name || 'Not entered'}</dd></div>
      <div><dt>Order amount</dt><dd>{values.orderAmount || '—'}</dd></div>
      <div><dt>Discount</dt><dd>{values.discountAmount || '—'}</dd></div>
      <div><dt>Net amount</dt><dd>{values.netAmount || '—'}</dd></div>
    </dl>
    <button className="workspace-primary" type="button" disabled={!values.name?.trim() || !values.netAmount}
      onClick={() => publish('project:approvalCompleted', { status: 'approved' })}>Mark review approved</button>
    <p className="muted">Review status is for this session only and is not saved.</p>
  </>
}
