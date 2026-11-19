import { DynamicField } from './DynamicField'
import { ListField } from './ListField'
import { OptionsField } from './OptionsField'
import { TextField } from './TextField'
import type { FormConfig } from '../types/formConfig'
import type { FormValues } from '../types/formRecord'

interface DynamicFormProps {
  config: FormConfig
  values: FormValues
  isStatic: boolean
  saving: boolean
  onChange: (key: string, value: string) => void
  onSubmit: () => void
}

export function DynamicForm({ config, values, isStatic, saving, onChange, onSubmit }: DynamicFormProps) {
  // Static fields are always Name, Category and Priority, rendered directly (not looped from config).
  const nameField = config.fields.find((f) => f.key === 'name')
  const categoryField = config.fields.find((f) => f.key === 'category')
  const priorityField = config.fields.find((f) => f.key === 'priority')

  return (
    // The browser runs native `required` validation first; onSubmit only fires when the form is valid.
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      {nameField && <TextField field={nameField} value={values.name ?? ''} onChange={onChange} />}
      {categoryField && <ListField field={categoryField} value={values.category ?? ''} onChange={onChange} />}
      {priorityField && <OptionsField field={priorityField} value={values.priority ?? ''} onChange={onChange} />}

      {/* Dynamic fields are generated entirely from config.dynamicFields; hidden in static mode. */}
      {!isStatic &&
        config.dynamicFields.map((field) => (
          <DynamicField key={field.label} field={field} value={values[field.label] ?? ''} onChange={onChange} />
        ))}

      <button type="submit" disabled={saving} aria-busy={saving}>
        {saving ? 'Saving...' : 'Save'}
      </button>
    </form>
  )
}
