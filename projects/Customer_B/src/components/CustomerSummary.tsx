/** Read-only customer information from the current form, not a separate record. */
export default function CustomerSummary({ context }: {
  context: { formData: Readonly<Record<string, string>> }
}) {
  return <dl className="order-totals">
    <div><dt>Customer name</dt><dd>{context.formData.name || 'Not entered'}</dd></div>
    <div><dt>Priority</dt><dd>{context.formData.priority || 'Not selected'}</dd></div>
  </dl>
}
