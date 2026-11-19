import type { FormConfig } from './types/formConfig'
import type { FormRecord, FormValues, SaveRecordPayload } from './types/formRecord'

// Existing record wins; otherwise (no record, or a field added to config later) use the config default.
export function buildInitialValues(config: FormConfig, record: FormRecord | null): FormValues {
  const nameField = config.fields.find((f) => f.key === 'name')
  const categoryField = config.fields.find((f) => f.key === 'category')
  const priorityField = config.fields.find((f) => f.key === 'priority')

  const values: FormValues = {
    name: record?.name ?? nameField?.default ?? '',
    category: record?.category ?? categoryField?.default ?? '',
    priority: record?.priority ?? priorityField?.default ?? '',
  }

  for (const dynamicField of config.dynamicFields) {
    // No record yet: fall back to the config default. Record exists: use its value for this
    // label if present, otherwise treat it as unset (not the config default).
    const raw = record
      ? (record.dynamicFields.find((f) => f.label === dynamicField.label)?.value ?? null)
      : dynamicField.default
    values[dynamicField.label] = raw ?? ''
  }

  return values
}

// The API expects null (not "") for an empty optional value.
export function toSavePayload(values: FormValues, config: FormConfig): SaveRecordPayload {
  return {
    name: values.name ?? '',
    category: values.category ?? '',
    priority: values.priority ?? '',
    dynamicFields: config.dynamicFields.map((field) => {
      const value = values[field.label]
      return { label: field.label, value: value === '' || value === undefined ? null : value }
    }),
  }
}
