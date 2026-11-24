import type { FormField, FieldOption, FieldOptionsState } from './types/formConfig'
import type { FormValues } from './types/formRecord'
import { executeConfiguredApi } from './api/formApi'

export type OptionsState = Record<string, FieldOptionsState>

/**
 * Validates field keys and dependency references and returns API-backed fields
 * in dependency order. A depth-first traversal detects cycles before any network
 * request can execute, while allowing static fields to act as dependency roots.
 * Rejects unknown references and duplicate keys so configuration errors cannot
 * produce ambiguous selections or recursive API calls.
 */
export function orderApiFields(fields: FormField[]): FormField[] {
  const byKey = new Map(fields.map(field => [field.key, field]))
  if (byKey.size !== fields.length) throw new Error('Duplicate field key.')
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const ordered: FormField[] = []
  function visit(field: FormField) {
    if (visiting.has(field.key)) throw new Error('Circular field dependency: ' + field.key)
    if (visited.has(field.key)) return
    visiting.add(field.key)
    for (const key of field.dependsOn ?? []) {
      const parent = byKey.get(key)
      if (!parent) throw new Error('Unknown parent field: ' + key)
      visit(parent)
    }
    visiting.delete(field.key)
    visited.add(field.key)
    if (field.dataSource) ordered.push(field)
  }
  fields.forEach(visit)
  return ordered
}

/**
 * Finds every API-backed descendant affected by a changed field, including
 * indirect dependencies further down a chain. Uses the validated topological
 * order so each newly affected field can identify its own dependents without
 * recursive state updates. Returns the field definitions whose selections and
 * option lists must be cleared before refreshing the form.
 */
export function affectedApiFields(fields: FormField[], changedKey: string): FormField[] {
  const affected = new Set([changedKey])
  return orderApiFields(fields).filter(field => {
    if (!(field.dependsOn ?? []).some(key => affected.has(key))) return false
    affected.add(field.key)
    return true
  })
}

/**
 * Loads configured dropdowns in dependency order using the provided form values
 * and existing option state. Restores valid saved selections, clears selections
 * that no longer exist, and disables children whose parents are unavailable.
 * Returns a new state snapshot rather than mutating React state, leaving request
 * freshness and presentation to the calling component.
 */
export async function loadApiFields(
  fields: FormField[],
  values: FormValues,
  initial: OptionsState = {},
  targets?: Set<string>,
  execute: (config: NonNullable<FormField['dataSource']>, values: FormValues) => Promise<FieldOption[]> = executeConfiguredApi,
): Promise<{ values: FormValues; state: OptionsState }> {
  const next = { ...values }
  const state = { ...initial }
  for (const field of orderApiFields(fields)) {
    if (targets && !targets.has(field.key)) continue
    const disabled = (field.dependsOn ?? []).some(key => !next[key] || state[key]?.disabled || state[key]?.error)
    if (disabled) {
      next[field.key] = ''
      state[field.key] = { options: [], loading: false, disabled: true }
      continue
    }
    try {
      const options = await execute(field.dataSource!, next)
      const value = next[field.key] ?? ''
      next[field.key] = options.some(option => option.value === value) ? value : ''
      state[field.key] = { options, loading: false, disabled: !options.length }
    } catch (error) {
      next[field.key] = ''
      state[field.key] = { options: [], loading: false, disabled: true, error: error instanceof Error ? error.message : 'Loading options failed.' }
    }
  }
  return { values: next, state }
}
