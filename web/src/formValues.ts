import type { FormConfig, DynamicFieldConfig } from './types/formConfig'
import type { FormRecord, FormValues, SaveRecordPayload } from './types/formRecord'

/**
 * Builds the initial form state from saved record values and configured
 * defaults. Preserves the existing category name-to-identifier compatibility
 * mapping and initializes additional configured fields without requiring
 * explicit assignments for each key. Dynamic field values are restored
 * independently so hidden values remain available without changing the existing
 * backend record persistence contract.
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

  return values
}

export function toSavePayload(
  values: FormValues,
  visibleFields: DynamicFieldConfig[],
  config: FormConfig,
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
    dynamicFields: visibleFields.map((field) => {
      const value = values[field.label]
      return { label: field.label, value: value === '' || value === undefined ? null : value }
    }),
  }
}
