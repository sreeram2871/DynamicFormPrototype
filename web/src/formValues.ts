import type { FormConfig, DynamicFieldConfig } from './types/formConfig'
import type { FormRecord, FormValues, SaveRecordPayload } from './types/formRecord'
import type { GridValues } from './types/gridRecord'
import { toGridPayload } from './gridValues.ts'

/**
 * Builds the initial form state from saved record values and configured
 * defaults. Preserves the existing category name-to-identifier compatibility
 * mapping and initializes additional configured fields without requiring
 * explicit assignments for each key. Dynamic field values are restored
 * independently so hidden values remain available. Restores configured component
 * instances from server-returned child values, without sharing state between instances.
 */
export function buildInitialValues(config: FormConfig, record: FormRecord | null): FormValues {
  const nameField = config.fields.find((field) => field.key === 'name')
  const categoryField = config.fields.find((field) => field.key === 'category')
  const priorityField = config.fields.find((field) => field.key === 'priority')
  const studentStatusField = config.fields.find((field) => field.key === 'studentStatus')

  const savedCategory = record?.categoryId
    ? config.categories.find((category) => category.id === record.categoryId)
    : undefined
  const categoryId = savedCategory?.id ??
    config.categories.find((category) => category.name === (record?.category ?? categoryField?.default))?.id ??
    null

  const values: FormValues = {
    name: record?.name ?? nameField?.default ?? '',
    category: categoryId?.toString() ?? '',
    categoryDependentOptionId: record?.categoryDependentOptionId?.toString() ?? '',
    priority: record?.priority ?? priorityField?.default ?? '',
    studentStatus: record?.studentStatus ?? studentStatusField?.default ?? 'Yes',
  }

  for (const field of config.fields) {
    if (!(field.key in values)) values[field.key] = field.default ?? ''
  }

  for (const field of config.dynamicFields) {
    const saved = record?.dynamicFields.find((item) => item.label === field.label)?.value
    values[field.label] = record ? (saved ?? '') : (field.default ?? '')
  }

  for (const component of config.components ?? []) {
    const saved = record?.components?.find(item =>
      item.instanceKey === component.instance.key && item.componentKey === component.instance.componentKey)
    if (!saved) continue
    for (const field of component.fields) {
      const key = field.key.slice(component.instance.key.length + 1)
      if (Object.hasOwn(saved.values, key)) values[field.key] = saved.values[key] ?? ''
    }
  }

  return values
}

/**
 * Builds the existing record request together with independently keyed reusable
 * component instances. Converts qualified child keys back to their definition
 * keys, includes empty optional instances to express explicit clearing, and
 * excludes fields not present in current metadata. Preserves the existing base
 * and conditional field serialization and category identifier conversion. Includes configured grid collections.
 */
export function toSavePayload(
  values: FormValues,
  visibleFields: DynamicFieldConfig[],
  config: FormConfig,
  gridValues: GridValues = {},
): SaveRecordPayload {
  const categoryId = values.category ? Number(values.category) : null
  const categoryName = config.categories.find((category) => category.id === categoryId)?.name ??
    values.category

  return {
    name: values.name ?? '',
    category: categoryName ?? '',
    categoryId: Number.isInteger(categoryId) ? categoryId : null,
    categoryDependentOptionId: values.categoryDependentOptionId
      ? Number(values.categoryDependentOptionId)
      : null,
    studentStatus: values.studentStatus || 'Yes',
    priority: values.priority ?? '',
    components: (config.components ?? []).map(component => ({
      componentKey: component.instance.componentKey,
      instanceKey: component.instance.key,
      values: Object.fromEntries(component.fields.map(field => [
        field.key.slice(component.instance.key.length + 1), values[field.key] ?? '',
      ])),
    })),
    grids: toGridPayload(config, gridValues),
    dynamicFields: visibleFields.map((field) => {
      const value = values[field.label]
      return { label: field.label, value: value === '' || value === undefined ? null : value }
    }),
  }
}
