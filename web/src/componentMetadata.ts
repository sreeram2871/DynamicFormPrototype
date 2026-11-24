import type { FormConfig, FormField, RawFormConfig } from './types/formConfig'
import type { FormValues } from './types/formRecord'
import type { ResolvedComponent } from './types/componentConfig'
import { orderApiFields } from './dynamicOptions.ts'

const keyPattern = /^[A-Za-z][A-Za-z0-9_-]*$/
const primitiveTypes = new Set(['text', 'list', 'options'])

/**
 * Validates primitive field metadata before it is used by rendering,
 * initialization or the dependency engine. Rejects unsupported or nested
 * component types, malformed keys, missing labels and invalid required or
 * default values. Applies the same checks to base fields and reusable child
 * fields so inconsistent definitions produce explicit configuration failures
 * instead of disappearing silently.
 */
function checkField(field: FormField): void {
  if (!field || typeof field.key !== 'string' || !keyPattern.test(field.key) || !primitiveTypes.has(field.type) ||
      typeof field.label !== 'string' || !field.label.trim() ||
      typeof field.required !== 'boolean' ||
      (field.default !== null && typeof field.default !== 'string')) {
    throw new Error('Invalid primitive field: ' + (field?.key ?? 'unknown'))
  }
  if (field.options !== undefined && (!Array.isArray(field.options) || field.options.some(option => typeof option !== 'string'))) {
    throw new Error('Invalid field options: ' + field.key)
  }
  if (field.dependsOn !== undefined && (!Array.isArray(field.dependsOn) || field.dependsOn.some(key => typeof key !== 'string'))) {
    throw new Error('Invalid dependencies: ' + field.key)
  }
}

/**
 * Copies configured API parameter bindings into the namespace of a component
 * instance. Literal parameter values remain unchanged, while field references
 * must identify declared child fields belonging to the same reusable
 * definition. Returns new parameter objects without mutating the shared
 * metadata, preventing one instance from borrowing values or dependencies from
 * another instance.
 */
function scopeBindings(bindings: Record<string, string> | undefined, prefix: string, children: Set<string>): Record<string, string> | undefined {
  if (!bindings) return undefined
  const result: Record<string, string> = Object.create(null)
  for (const [key, value] of Object.entries(bindings)) {
    if (typeof value !== 'string') throw new Error('Invalid API binding: ' + key)
    if (value.startsWith('$') && !children.has(value.slice(1))) throw new Error('Unknown component API binding: ' + value)
    result[key] = value.startsWith('$') ? '$' + prefix + '.' + value.slice(1) : value
  }
  return result
}

/**
 * Resolves form items into a flat primitive field list and a separate
 * collection of reusable component instances. Validates identifiers against
 * other instances and SQL-defined fields, scopes child keys and dependency
 * bindings, and checks the dependency graph before any API request. Returns new metadata
 * suitable for existing API and validation utilities without modifying shared
 * definitions.
 */
export function resolveFormMetadata(raw: RawFormConfig, supportedTypes: readonly string[]): FormConfig {
  if (!Array.isArray(raw.fields) || !Array.isArray(raw.dynamicFields)) throw new Error('Invalid form configuration.')
  const definitions = raw.componentDefinitions ?? {}
  if (typeof definitions !== 'object' || Array.isArray(definitions)) throw new Error('Invalid component definitions.')
  const keys = new Set(raw.dynamicFields.map(field => field.label.toLowerCase()))
  const fields: FormField[] = []
  const components: ResolvedComponent[] = []
  for (const item of raw.fields) {
    if (!item || typeof item.key !== 'string' || !keyPattern.test(item.key) || keys.has(item.key.toLowerCase())) {
      throw new Error('Invalid or duplicate form key: ' + item?.key)
    }
    keys.add(item.key.toLowerCase())
    if (item.type !== 'component') {
      checkField(item)
      fields.push(item)
      continue
    }
    if (typeof item.label !== 'string' || !item.label.trim() || typeof item.required !== 'boolean' ||
        typeof item.componentKey !== 'string' || !Object.hasOwn(definitions, item.componentKey)) {
      throw new Error('Invalid component reference: ' + item.key)
    }
    const definition = definitions[item.componentKey]
    if (!definition || !supportedTypes.includes(definition.type) || !Array.isArray(definition.fields) || !definition.fields.length) {
      throw new Error('Unsupported or empty component: ' + item.componentKey)
    }
    const children = new Set<string>()
    const normalizedChildren = new Set<string>()
    for (const child of definition.fields) {
      checkField(child)
      if (normalizedChildren.has(child.key.toLowerCase())) throw new Error('Duplicate component field: ' + child.key)
      normalizedChildren.add(child.key.toLowerCase())
      children.add(child.key)
    }
    const scopedFields = definition.fields.map(child => {
      const key = item.key + '.' + child.key
      if (keys.has(key.toLowerCase())) throw new Error('Duplicate scoped field: ' + key)
      keys.add(key.toLowerCase())
      const dependsOn = child.dependsOn?.map(parent => {
        if (!children.has(parent)) throw new Error('Unknown component dependency: ' + parent)
        return item.key + '.' + parent
      })
      const dataSource = child.dataSource ? {
        ...child.dataSource,
        pathParameters: scopeBindings(child.dataSource.pathParameters, item.key, children),
        queryParameters: scopeBindings(child.dataSource.queryParameters, item.key, children),
      } : undefined
      return { ...child, key, dependsOn, dataSource }
    })
    components.push({ instance: item, type: definition.type, fields: scopedFields })
    fields.push(...scopedFields)
  }
  // Component values are local-only, so SQL conditional rules must not depend on them.
  const localKeys = new Set(components.flatMap(component => component.fields.map(field => field.key.toLowerCase())))
  if (raw.controllingFields?.some(key => localKeys.has(key.toLowerCase()))) throw new Error('Local component fields cannot control persisted conditional rules.')
  if (fields.some(field => !localKeys.has(field.key.toLowerCase()) && field.dependsOn?.some(key => localKeys.has(key.toLowerCase())))) {
    throw new Error('Persisted fields cannot depend on local component values.')
  }
  orderApiFields(fields)
  return { ...raw, fields, items: raw.fields, components, categories: [] }
}

/**
 * Determines whether a reusable component is active for mandatory validation.
 * Required instances are always active; optional instances become active when
 * any child contains a nonblank value. Uses the current qualified values
 * rather than shared metadata or component-local React state, ensuring the
 * same required behaviour is available to rendering and form validation.
 */
export function isComponentActive(component: ResolvedComponent, values: FormValues): boolean {
  return component.instance.required || component.fields.some(field => (values[field.key] ?? '').trim() !== '')
}

/**
 * Restores the local-only values of every configured component after the
 * existing record API returns a saved base record. Copies only known qualified
 * component keys from the previous form state, preserving server-returned base
 * values and hidden dynamic values. Does not persist component data or retain
 * fields removed from the current configuration.
 */
export function retainComponentValues(config: FormConfig, saved: FormValues, previous: FormValues): FormValues {
  const result = { ...saved }
  for (const component of config.components ?? []) {
    for (const field of component.fields) {
      if (Object.hasOwn(previous, field.key)) result[field.key] = previous[field.key]
    }
  }
  return result
}
