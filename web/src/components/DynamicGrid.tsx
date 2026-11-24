import { useState } from 'react'
import type { ResolvedGrid } from '../types/gridConfig'
import type { GridRow } from '../types/gridRecord'
import type { FieldErrors } from '../types/validation'

interface Props {
  grid: ResolvedGrid
  rows: GridRow[]
  errors: FieldErrors
  saving: boolean
  onDelete: (gridKey: string, rowId: string) => void
  onAdd?: (gridKey: string) => void
}

/**
 * Renders a reusable component collection as a metadata-driven accessible table.
 * Displays configured columns in order, supports independent row details and
 * confirms local removal before notifying the parent state owner. Leaves the
 * optional Add callback available for the next popup increment. Never performs
 * network requests or directly mutates the supplied row values.
 */
export function DynamicGrid({ grid, rows, errors, saving, onDelete, onAdd }: Props) {
  const [viewing, setViewing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const { instance, definition } = grid
  const detail = rows.find(row => row.rowId === viewing)
  const gridErrors = Object.entries(errors).filter(([key]) => key === instance.key || key.startsWith(instance.key + '.'))
  return (
    <section className="dynamic-grid" id={instance.key} tabIndex={-1} aria-labelledby={instance.key + '-heading'}
      aria-invalid={gridErrors.length > 0} aria-describedby={gridErrors.length ? instance.key + '-errors' : undefined}>
      <div className="grid-heading">
        <h2 id={instance.key + '-heading'}>{instance.label}{instance.required && <span className="required-indicator"> *</span>}</h2>
        <button type="button" disabled={saving || !onAdd || rows.length >= 100}
          onClick={() => onAdd?.(instance.key)} title={!onAdd ? 'Available in TR-005' : undefined}>Add {definition.type}</button>
      </div>
      {!onAdd && <p className="muted">Address entry is available in the next increment (TR-005).</p>}
      {!!gridErrors.length && <ul id={instance.key + '-errors'} className="field-error">{gridErrors.map(([key, message]) => <li key={key}>{message}</li>)}</ul>}
      <div className="grid-scroll">
        <table>
          <caption className="sr-only">{instance.label}</caption>
          <thead><tr><th scope="col">#</th>{instance.columns.map(column => <th scope="col" key={column.key}>{column.label}</th>)}<th scope="col">Actions</th></tr></thead>
          <tbody>
            {rows.map((row, index) => <tr key={row.rowId}>
              <td>{index + 1}</td>
              {instance.columns.map(column => <td key={column.key}>{row.values[column.key] || '—'}</td>)}
              <td><div className="grid-actions">
                <button type="button" disabled={saving} aria-label={'View row ' + (index + 1)} onClick={() => { setViewing(viewing === row.rowId ? null : row.rowId); setDeleting(null) }}>View</button>
                <button type="button" disabled={saving} aria-label={'Delete row ' + (index + 1)} onClick={() => { setDeleting(row.rowId); setViewing(null) }}>Delete</button>
              </div></td>
            </tr>)}
            {!rows.length && <tr><td colSpan={instance.columns.length + 2}>No records available.</td></tr>}
          </tbody>
        </table>
      </div>
      {detail && <div className="grid-detail"><h3>Record details</h3><dl>{definition.fields.map(field => <div key={field.key}><dt>{field.label}</dt><dd>{detail.values[field.key] || '—'}</dd></div>)}</dl>
        <button type="button" onClick={() => setViewing(null)}>Close</button></div>}
      {deleting && rows.some(row => row.rowId === deleting) && <div className="grid-detail" role="group" aria-label="Confirm deletion">
        <p>Remove this record? Changes are persisted only when the main form is saved.</p>
        <div className="grid-actions"><button type="button" onClick={() => setDeleting(null)}>Cancel</button>
          <button type="button" disabled={saving} onClick={() => { onDelete(instance.key, deleting); setDeleting(null) }}>Delete record</button></div>
      </div>}
      <p className="muted">{rows.length} record(s)</p>
    </section>
  )
}
