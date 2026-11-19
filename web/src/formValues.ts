import type { FormConfig, DynamicFieldConfig } from './types/formConfig'
import type { FormRecord, FormValues, SaveRecordPayload } from './types/formRecord'

// Keep values for every configured dynamic field in state, even while fields are hidden.
export function buildInitialValues(config: FormConfig, record: FormRecord | null): FormValues {
  const nameField = config.fields.find((field) => field.key === 'name')
  const categoryField = config.fields.find((field) => field.key === 'category')
  const priorityField = config.fields.find((field) => field.key === 'priority')

  const values: FormValues = {
    name: record?.name ?? nameField?.default ?? '',
    category: record?.category ?? categoryField?.default ?? '',
    priority: record?.priority ?? priorityField?.default ?? '',
  }

  for (const field of config.dynamicFields) {
    const saved = record?.dynamicFields.find((item) => item.label === field.label)?.value
    values[field.label] = record ? (saved ?? '') : (field.default ?? '')
  }

  return values
}

// Submit only currently visible fields. The API independently checks the dependency rules.
export function toSavePayload(
  values: FormValues,
  visibleFields: DynamicFieldConfig[],
): SaveRecordPayload {
  return {
    name: values.name ?? '',
    category: values.category ?? '',
    priority: values.priority ?? '',
    dynamicFields: visibleFields.map((field) => {
      const value = values[field.label]
      return { label: field.label, value: value === '' || value === undefined ? null : value }
    }),
  }
}