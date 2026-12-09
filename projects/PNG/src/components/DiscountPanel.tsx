import type { RemoteComponentProps } from '../contracts'

export default function DiscountPanel({ context, onChange }: RemoteComponentProps) {
  const values = context.formData
  return <>
    <div className="order-fields">
      <div className="field">
        <label htmlFor="order-amount">Order amount</label>
        <input id="order-amount" type="number" min="0" max="100000000" step="0.01" value={values.orderAmount ?? ''}
          onChange={event => onChange('orderAmount', event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="order-customer-type">Customer type</label>
        <select id="order-customer-type" value={values.customerType ?? 'Retail'} onChange={event => onChange('customerType', event.target.value)}>
          <option>Retail</option><option>Distributor</option>
        </select>
      </div>
    </div>
    <dl className="order-totals">
      <div><dt>Discount amount</dt><dd>{values.discountAmount || '—'}</dd></div>
      <div><dt>Net amount</dt><dd>{values.netAmount || '—'}</dd></div>
    </dl>
    <small className="muted">Order estimates are not included in the saved record.</small>
  </>
}
