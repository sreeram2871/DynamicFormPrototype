import type { RemoteComponentProps } from '../contracts'

export default function DiscountPanel({ context, onChange }: RemoteComponentProps) {
  const values = context.formData
  return (
    <section aria-label="Project discount">
      <h3>Project discount (draft only)</h3>
      <label>Order amount
        <input type="number" min="0" max="100000000" step="0.01" value={values.orderAmount ?? ''}
          onChange={event => onChange('orderAmount', event.target.value)} />
      </label>
      <label>Customer type
        <select value={values.customerType ?? 'Retail'} onChange={event => onChange('customerType', event.target.value)}>
          <option>Retail</option><option>Distributor</option>
        </select>
      </label>
      <p>Discount: {values.discountAmount ?? '—'}</p>
      <p>Net amount: {values.netAmount ?? '—'}</p>
      <small>These sample values are not stored in the core record.</small>
    </section>
  )
}
