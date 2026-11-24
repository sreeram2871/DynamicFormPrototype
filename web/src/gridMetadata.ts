import type { ComponentDefinition } from './types/componentConfig'
import type { GridConfig, ResolvedGrid } from './types/gridConfig'
import { orderApiFields } from './dynamicOptions.ts'

/**
 * Resolves a grid against its already validated reusable definition and checks
 * that all configured columns reference real child fields. Rejects duplicate
 * columns, empty headings and invalid local API dependency graphs before any
 * record is rendered. Retains definition fields independently of column visibility
 * so hidden values are not discarded during serialization.
 */
export function resolveGridMetadata(instance: GridConfig, definition: ComponentDefinition): ResolvedGrid {
  if (instance.key.length > 100 || instance.componentKey.length > 100 ||
      !Array.isArray(instance.columns) || !instance.columns.length) {
    throw new Error('Invalid grid configuration: ' + instance.key)
  }
  const fields = new Set(definition.fields.map(field => field.key))
  const seen = new Set<string>()
  for (const column of instance.columns) {
    if (!column || !fields.has(column.key) || seen.has(column.key) ||
        typeof column.label !== 'string' || !column.label.trim()) {
      throw new Error('Invalid or duplicate grid column: ' + column?.key)
    }
    seen.add(column.key)
  }
  orderApiFields(definition.fields)
  return { instance, definition }
}
