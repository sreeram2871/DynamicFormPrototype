import type { FormConfig, DynamicFieldConfig } from './types/formConfig'
import type { FormValues } from './types/formRecord'
import { isComponentActive } from './componentMetadata.ts'
import type { ValidationField, ValidationResult, FieldErrors } from './types/validation'

/**
 * Normalizes base, applicable SQL dynamic and reusable component fields into
 * one ordered validation list. Applies component-level required semantics to
 * child fields using current scoped values, and includes instance names in
 * error labels. Omits dynamic fields in static mode and matches the rendered
 * control order so the first invalid field receives appropriate focus.
 */
export function getValidationFields(config: FormConfig, visible: DynamicFieldConfig[], isStatic: boolean, values: FormValues = {}): ValidationField[] {
  const componentKeys = new Set((config.components ?? []).flatMap(component => component.fields.map(field => field.key)))
  return [
    ...config.fields.filter(field => !componentKeys.has(field.key)).map(field => ({ key: field.key, label: field.label, required: field.required, type: field.type })),
    ...(isStatic ? [] : visible.map(field => ({ key: field.label, label: field.title, required: field.required, type: field.type }))),
    ...(config.components ?? []).flatMap(component => component.fields.map(field => ({
      key: field.key, label: component.instance.label + ' - ' + field.label,
      required: isComponentActive(component, values) && field.required, type: field.type,
    }))),
  ]
}

/**
 * Evaluates mandatory fields using their normalized metadata and current form
 * values. Rejects missing and whitespace-only strings and requires a checked
 * value for mandatory checkboxes. Returns errors keyed by field identifier in
 * rendering order, with the first invalid field identified separately. Does not
 * mutate form values, trigger network requests or manipulate the interface.
 */
export function validateForm(fields: ValidationField[], values: FormValues): ValidationResult {
  const errors: FieldErrors = Object.create(null)
  for (const field of fields) {
    if (!field.required) continue
    const value = values[field.key] ?? ''
    const missing = field.type.toLowerCase() === 'checkbox' ? value !== 'true' : !value.trim()
    if (missing) errors[field.key] = field.label + ' is required.'
  }
  const firstInvalidField = fields.find(field => errors[field.key])?.key ?? null
  return { errors, firstInvalidField, isValid: firstInvalidField === null }
}

/**
 * Associates server validation messages with currently applicable field
 * identifiers without assuming a fixed list of business fields. Matches exact
 * keys first, then case-insensitive keys and supported category identifier
 * aliases. Keeps unrecognized messages separate for the general alert, avoiding
 * incorrect highlighting of hidden or unrelated fields. Returns a fresh error
 * map.
 */
export function mapServerErrors(fields: ValidationField[], errors: Record<string, string[]>): { errors: FieldErrors; general: string[] } {
  const mapped: FieldErrors = Object.create(null)
  const general: string[] = []
  for (const [key, messages] of Object.entries(errors)) {
    const normalized = key.toLowerCase() === 'categoryid' ? 'category' : key.toLowerCase()
    const field = fields.find(item => item.key === key) ?? fields.find(item => item.key.toLowerCase() === normalized)
    const message = messages.join(' ')
    if (field) mapped[field.key] = [mapped[field.key], message].filter(Boolean).join(' ')
    else general.push(message)
  }
  return { errors: mapped, general }
}
