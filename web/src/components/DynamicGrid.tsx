import { useEffect, useState } from 'react'
import { resolveGridLabels } from '../gridLabels'
import { executeConfiguredApi } from '../api/formApi'
import type { ResolvedGrid } from '../types/gridConfig'
import type { GridRow } from '../types/gridRecord'
import type { FieldErrors } from '../types/validation'

interface Props {
  grid: ResolvedGrid
  rows: GridRow[]
  errors: FieldErrors
  saving: boolean
  onDelete: (gridKey: string, rowId: string) => void
  onAdd: (gridKey: string) => void
  onEdit: (gridKey: string, rowId: string) => void
}

/**
 * Renders a reusable component collection as a metadata-driven accessible table.
 * Displays configured columns in order, supports independent row details and
 * confirms local removal before notifying the parent state owner. Delegates
 * Add and Edit actions to the reusable popup host. Never performs
 * write requests or directly mutates supplied values. Read-only option lookups
 * resolve display labels independently from the persisted identifiers.
 */
export function DynamicGrid({ grid, rows, errors, saving, onDelete, onAdd, onEdit }: Props) {
  const [viewing, setViewing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const { instance, definition } = grid
  const [labelSnapshot, setLabelSnapshot] = useState<{ rows: GridRow[]; grid: ResolvedGrid; labels: Record<string, Record<string, string>> } | null>(null)
  useEffect(() => {
    let cancelled = false
    if (definition.fields.some(field => field.dataSource)) {
      void resolveGridLabels(definition.fields, rows, executeConfiguredApi).then(labels => {
        if (!cancelled) setLabelSnapshot({ rows, grid, labels })
      }).catch(() => {
        if (!cancelled) setLabelSnapshot({ rows, grid, labels: {} })
      })
    }
    return () => { cancelled = true }
  }, [definition, grid, rows])
  const labels = labelSnapshot?.rows === rows && labelSnapshot.grid === grid ? labelSnapshot.labels : null

  /**
   * Chooses the visible value for a grid cell or record detail without altering
   * the underlying row. Static fields display their stored text; API-backed
   * fields display the resolved option label, a loading indication, or an
   * unavailable marker when the lookup fails. Empty values use a consistent dash.
   */
  function displayValue(row: GridRow, key: string): string {
    const raw = row.values[key]
    if (!raw) return '—'
    if (!definition.fields.find(field => field.key === key)?.dataSource) return raw
    return labels ? labels[row.rowId]?.[key] ?? raw + ' (unavailable)' : raw + ' (loading label…)'
  }

  const detail = rows.find(row => row.rowId === viewing)
  const gridErrors = Object.entries(errors).filter(([key]) => key === instance.key || key.startsWith(instance.key + '.'))
  return (
    <section className="dynamic-grid" id={instance.key} tabIndex={-1} aria-labelledby={instance.key + '-heading'}
      aria-invalid={gridErrors.length > 0} aria-describedby={gridErrors.length ? instance.key + '-errors' : undefined}>
      <div className="grid-heading">
        <h2 id={instance.key + '-heading'}>{instance.label}{instance.required && <span className="required-indicator"> *</span>}</h2>
        <button type="button" disabled={saving || rows.length >= 100}
          onClick={() => { setViewing(null); setDeleting(null); onAdd(instance.key) }}>Add {definition.type}</button>
      </div>
      {!!gridErrors.length && <ul id={instance.key + '-errors'} className="field-error">{gridErrors.map(([key, message]) => <li key={key}>{message}</li>)}</ul>}
      <div className="grid-scroll">
        <table>
          <caption className="sr-only">{instance.label}</caption>
          <thead><tr><th scope="col">#</th>{instance.columns.map(column => <th scope="col" key={column.key}>{column.label}</th>)}<th scope="col">Actions</th></tr></thead>
          <tbody>
            {rows.map((row, index) => <tr key={row.rowId}>
              <td>{index + 1}</td>
              {instance.columns.map(column => <td key={column.key}>{displayValue(row, column.key)}</td>)}
              <td><div className="grid-actions">
                <button type="button" disabled={saving} aria-label={'View row ' + (index + 1)} onClick={() => { setViewing(viewing === row.rowId ? null : row.rowId); setDeleting(null) }}>View</button>
                <button type="button" disabled={saving} aria-label={'Edit row ' + (index + 1)} onClick={() => { setViewing(null); setDeleting(null); onEdit(instance.key, row.rowId) }}>Edit</button>
                <button type="button" disabled={saving} aria-label={'Delete row ' + (index + 1)} onClick={() => { setDeleting(row.rowId); setViewing(null) }}>Delete</button>
              </div></td>
            </tr>)}
            {!rows.length && <tr><td colSpan={instance.columns.length + 2}>No records available.</td></tr>}
          </tbody>
        </table>
      </div>
      {detail && <div className="grid-detail"><h3>Record details</h3><dl>{definition.fields.map(field => <div key={field.key}><dt>{field.label}</dt><dd>{displayValue(detail, field.key)}</dd></div>)}</dl>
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
