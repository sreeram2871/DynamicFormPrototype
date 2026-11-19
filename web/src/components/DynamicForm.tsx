import { DynamicField } from './DynamicField'
import { ListField } from './ListField'
import { OptionsField } from './OptionsField'
import { TextField } from './TextField'
import type { FormConfig, DynamicFieldConfig } from '../types/formConfig'
import type { FormValues } from '../types/formRecord'

interface DynamicFormProps {
  config: FormConfig
  values: FormValues
  visibleDynamicFields: DynamicFieldConfig[]
  isStatic: boolean
  saving: boolean
  loadingDependencies: boolean
  onChange: (key: string, value: string) => void
  onSubmit: () => void
}

export function DynamicForm({
  config,
  values,
  visibleDynamicFields,
  isStatic,
  saving,
  loadingDependencies,
  onChange,
  onSubmit,
}: DynamicFormProps) {
  const nameField = config.fields.find((field) => field.key === 'name')
  const categoryField = config.fields.find((field) => field.key === 'category')
  const priorityField = config.fields.find((field) => field.key === 'priority')

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      {nameField && <TextField field={nameField} value={values.name ?? ''} onChange={onChange} />}
      {categoryField && <ListField field={categoryField} value={values.category ?? ''} onChange={onChange} />}
      {priorityField && <OptionsField field={priorityField} value={values.priority ?? ''} onChange={onChange} />}

      {!isStatic && (
        <section aria-label="Conditional fields">
          {loadingDependencies && <p role="status">Updating applicable fields...</p>}
          {!loadingDependencies && visibleDynamicFields.length === 0 && (
            <p className="muted">No additional fields apply to the current selections.</p>
          )}
          {!loadingDependencies && visibleDynamicFields.map((field) => (
            <DynamicField
              key={field.id}
              field={field}
              value={values[field.label] ?? ''}
              onChange={onChange}
            />
          ))}
        </section>
      )}

      <button type="submit" disabled={saving || loadingDependencies} aria-busy={saving || loadingDependencies}>
        {saving ? 'Saving...' : loadingDependencies ? 'Updating fields...' : 'Save'}
      </button>
    </form>
  )
}