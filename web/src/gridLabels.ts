import type { FormField, FieldOption } from './types/formConfig'
import type { GridRow } from './types/gridRecord'
import { loadApiFields } from './dynamicOptions.ts'

/**
 * Resolves display-only labels for saved API-backed fields using each row's
 * original values and its own dependency graph. Delegates lookup and parent
 * validation to the existing option engine, retaining original identifiers
 * when options are unavailable. Never mutates persisted values or changes
 * the payload used by the main form's save operation.
 */
export async function resolveGridLabels(fields: FormField[], rows: GridRow[],
  execute: (source: NonNullable<FormField['dataSource']>, values: Record<string, string>) => Promise<FieldOption[]>,
): Promise<Record<string, Record<string, string>>> {
  const apiFields = fields.filter(field => field.dataSource)
  if (!apiFields.length) return {}
  const result: Record<string, Record<string, string>> = Object.create(null)
  // Sequential row processing avoids issuing hundreds of concurrent requests.
  for (const row of rows) {
    const values = Object.fromEntries(fields.map(field => [field.key, row.values[field.key] ?? '']))
    const loaded = await loadApiFields(fields, values, execute)
    result[row.rowId] = Object.fromEntries(apiFields.map(field => {
      const raw = values[field.key]
      const label = loaded.state[field.key]?.options.find(option => option.value === raw)?.label
      return [field.key, raw ? label ?? raw + ' (unavailable)' : '—']
    }))
  }
  return result
}
