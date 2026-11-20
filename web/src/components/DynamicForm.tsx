import { DependentDropdown } from './DependentDropdown'
import { DynamicField } from './DynamicField'
import { ListField } from './ListField'
import { OptionsField } from './OptionsField'
import { TextField } from './TextField'
import type { DependentOption, FormConfig, DynamicFieldConfig } from '../types/formConfig'
import type { FormValues } from '../types/formRecord'

interface DynamicFormProps {
  config: FormConfig
  values: FormValues
  visibleDynamicFields: DynamicFieldConfig[]
  dependentOptions: DependentOption[]
  isStatic: boolean
  saving: boolean
  loadingDependencies: boolean
  loadingDependentOptions: boolean
  onChange: (key: string, value: string) => void
  onSubmit: () => void
}

export function DynamicForm({
  config,
  values,
  visibleDynamicFields,
  dependentOptions,
  isStatic,
  saving,
  loadingDependencies,
  loadingDependentOptions,
  onChange,
  onSubmit,
}: DynamicFormProps) {
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      {config.fields.map((field) => {
        const value = values[field.key] ?? ''

        if (field.type === 'text') {
          return <TextField key={field.key} field={field} value={value} onChange={onChange} />
        }

        if (field.type === 'list') {
          const options = field.optionsSource === 'categories'
            ? config.categories.map((category) => ({
                value: String(category.id),
                label: category.name,
              }))
            : undefined

          return (
            <ListField
              key={field.key}
              field={field}
              value={value}
              onChange={onChange}
              options={options}
            />
          )
        }

        if (field.type === 'options') {
          return <OptionsField key={field.key} field={field} value={value} onChange={onChange} />
        }

        return null
      })}

      <DependentDropdown
        value={values.categoryDependentOptionId ?? ''}
        options={dependentOptions}
        disabled={!values.category}
        loading={loadingDependentOptions}
        onChange={(value) => onChange('categoryDependentOptionId', value)}
      />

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

      <button
        type="submit"
        disabled={saving || loadingDependencies || loadingDependentOptions}
        aria-busy={saving || loadingDependencies || loadingDependentOptions}
      >
        {saving
          ? 'Saving...'
          : loadingDependencies || loadingDependentOptions
            ? 'Updating fields...'
            : 'Save'}
      </button>
    </form>
  )
}
