import type { ResolvedGrid } from './types/gridConfig'
import type { GridRow } from './types/gridRecord'
import type { ResolvedComponent } from './types/componentConfig'
import type { FormValues } from './types/formRecord'
import type { FieldErrors } from './types/validation'
import { scopeComponentFields } from './componentMetadata.ts'
import { validateForm } from './formValidation.ts'
import { affectedApiFields, type OptionsState } from './dynamicOptions.ts'

/**
 * Builds a required reusable component for one grid editor session, with a
 * dedicated namespace for input identifiers and API bindings. Initializes its
 * draft from existing row values or metadata defaults without mutating either
 * source. Every grid row requires its mandatory children even when the owning
 * collection itself is optional.
 */
export function createComponentDraft(grid: ResolvedGrid, row?: GridRow): { component: ResolvedComponent; values: FormValues } {
  const prefix = grid.instance.key + '.editor'
  const component: ResolvedComponent = {
    instance: { key: prefix, label: grid.instance.label, type: 'component', componentKey: grid.instance.componentKey, required: true },
    type: grid.definition.type,
    fields: scopeComponentFields(grid.definition.fields, prefix),
  }
  const values = Object.fromEntries(grid.definition.fields.map(field => [
    prefix + '.' + field.key,
    row && Object.hasOwn(row.values, field.key) ? row.values[field.key] ?? '' : field.default ?? '',
  ]))
  return { component, values }
}

/**
 * Applies an input change to an independent draft and clears all transitive
 * API-backed descendants immediately. Returns the affected field identifiers
 * so the editor can invalidate pending requests and reload only the relevant
 * options. Unrelated fields retain their values and neither the original draft
 * nor the persisted grid row is modified.
 */
export function changeDraftValue(component: ResolvedComponent, values: FormValues, key: string, value: string) {
  const affected = affectedApiFields(component.fields, key)
  const next = { ...values, [key]: value }
  for (const field of affected) next[field.key] = ''
  return { values: next, affected }
}

/**
 * Checks a complete editor draft through the existing mandatory validator,
 * then verifies static and loaded API option membership and backend length
 * limits. Returns field-keyed errors for the shared renderer and validation
 * summary without modifying any inputs. Network failures and loading guards
 * remain the responsibility of the editor lifecycle.
 */
export function validateComponentDraft(component: ResolvedComponent, values: FormValues, options: OptionsState): FieldErrors {
  const errors = validateForm(component.fields, values).errors
  for (const field of component.fields) {
    const value = values[field.key] ?? ''
    if (!value.trim() || errors[field.key]) continue
    if (value.length > 4000) errors[field.key] = field.label + ' exceeds 4000 characters.'
    else if (field.dataSource && !options[field.key]?.options.some(option => option.value === value))
      errors[field.key] = field.label + ' is not an available option.'
    else if (!field.dataSource && field.options && !field.options.includes(value))
      errors[field.key] = field.label + ' is not a configured option.'
  }
  return errors
}

/**
 * Converts a validated scoped editor draft into the existing grid row contract.
 * Preserves the original row identifier and historical child keys during editing,
 * while replacing currently configured values with the user's draft selections.
 * New rows receive the caller-supplied identifier. This operation is entirely
 * local and does not invoke a persistence endpoint.
 */
export function buildDraftRow(grid: ResolvedGrid, values: FormValues, rowId: string, original?: GridRow): GridRow {
  const prefix = grid.instance.key + '.editor.'
  return {
    rowId: original?.rowId ?? rowId,
    componentKey: grid.instance.componentKey,
    values: { ...original?.values, ...Object.fromEntries(grid.definition.fields.map(field => [field.key, values[prefix + field.key] ?? ''])) },
  }
}
