import type { FormConfig } from './types/formConfig'
import type { FormRecord } from './types/formRecord'
import type { GridRecord, GridRow, GridValues } from './types/gridRecord'
import type { FieldErrors } from './types/validation'

/**
 * Restores configured grid collections independently from the record response.
 * Copies each row and its child values to prevent edits from mutating the
 * original response or other grid state. Initializes missing grids as empty
 * collections and retains historical keys in memory while leaving serialization
 * responsible for filtering against current metadata.
 */
export function buildGridValues(config: FormConfig, record: FormRecord | null): GridValues {
  return Object.fromEntries((config.grids ?? []).map(grid => [
    grid.instance.key,
    (record?.grids?.find(item => item.gridKey === grid.instance.key)?.rows ?? [])
      .map(row => ({ ...row, values: { ...row.values } })),
  ]))
}

/**
 * Serializes only currently configured grid collections and child field keys.
 * Includes an explicit empty collection to represent removal of all optional
 * rows and retains stable row identifiers and their ordering. Does not send
 * historical fields removed from metadata, which the backend preserves in
 * storage without treating them as unknown submitted values.
 */
export function toGridPayload(config: FormConfig, values: GridValues): GridRecord[] {
  return (config.grids ?? []).map(grid => ({
    gridKey: grid.instance.key,
    rows: (values[grid.instance.key] ?? []).map(row => ({
      rowId: row.rowId, componentKey: row.componentKey,
      values: Object.fromEntries(grid.definition.fields.map(field => [
        field.key, Object.hasOwn(row.values, field.key) ? row.values[field.key] : field.default ?? '',
      ])),
    })),
  }))
}

/**
 * Removes a single row from its owning grid without changing other collections,
 * row identifiers or the relative order of remaining records. Returns a fresh
 * state object for React and performs no database operation. Persistence is
 * intentionally deferred until the main form is submitted successfully through
 * the existing record API.
 */
export function removeGridRow(values: GridValues, gridKey: string, rowId: string): GridValues {
  return { ...values, [gridKey]: (values[gridKey] ?? []).filter(row => row.rowId !== rowId) }
}

/**
 * Checks collection requirements and mandatory child values before main form
 * submission. Uses configured labels and stable row identifiers to produce
 * precise validation paths for the grid summary and individual rows. Leaves
 * authoritative static and API option membership validation to the backend,
 * and does not alter loaded records or their historical values.
 */
export function validateGrids(config: FormConfig, values: GridValues): FieldErrors {
  const errors: FieldErrors = Object.create(null)
  for (const grid of config.grids ?? []) {
    const rows = values[grid.instance.key] ?? []
    if (grid.instance.required && !rows.length) errors[grid.instance.key] = grid.instance.label + ': At least one record is required.'
    if (rows.length > 100) errors[grid.instance.key] = grid.instance.label + ': At most 100 records are allowed.'
    rows.forEach((row: GridRow, index) => {
      for (const field of grid.definition.fields) {
        const value = row.values[field.key] ?? ''
        if (field.required && !value.trim()) {
          errors[grid.instance.key + '.' + row.rowId + '.' + field.key] = grid.instance.label + ' row ' + (index + 1) + ': ' + field.label + ' is required.'
        }
      }
    })
  }
  return errors
}

/**
 * Inserts or replaces a row in its owning configured grid using an immutable
 * state update. Rejects missing edit targets, cross-grid or case-insensitive
 * identifier collisions, reserved form keys and additions beyond the row limit.
 * Preserves existing row order and other collections, leaving database writes
 * exclusively to the main form submission.
 */
export function saveLocalGridRow(config: FormConfig, values: GridValues, gridKey: string, row: GridRow, editing: boolean): GridValues {
  const grid = config.grids?.find(item => item.instance.key === gridKey)
  if (!grid || row.componentKey !== grid.instance.componentKey || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(row.rowId))
    throw new Error('Invalid grid row.')
  const normalized = row.rowId.toLowerCase()
  if ((config.items ?? config.fields).some(item => item.key.toLowerCase() === normalized))
    throw new Error('Reserved row identifier.')
  const rows = values[gridKey] ?? []
  const index = rows.findIndex(item => item.rowId === row.rowId)
  const collision = Object.entries(values).some(([key, items]) => items.some(item =>
    item.rowId.toLowerCase() === normalized && !(editing && key === gridKey && item.rowId === row.rowId)))
  if (collision || (editing ? index < 0 : index >= 0 || rows.length >= 100))
    throw new Error('Row identifier or collection limit is invalid.')
  const next = { ...row, values: { ...row.values } }
  return { ...values, [gridKey]: editing ? rows.map((item, i) => i === index ? next : item) : [...rows, next] }
}
