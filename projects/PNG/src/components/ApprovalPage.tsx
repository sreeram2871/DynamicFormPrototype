import type { ExtensionContext } from '../contracts'

export default function ApprovalPage({ context, publish }: {
  context: ExtensionContext
  publish: (type: string, detail: Record<string, string>) => void
}) {
  return (
    <section>
      <h2>Order approval preview</h2>
      <p>Project: {context.projectCode}</p>
      <p>Record name: {context.formData.name || 'Not entered'}</p>
      <button type="button" onClick={() => publish('project:approvalCompleted', { status: 'approved' })}>
        Approve (demo only)
      </button>
      <p>No approval is persisted by this demonstration.</p>
    </section>
  )
}
