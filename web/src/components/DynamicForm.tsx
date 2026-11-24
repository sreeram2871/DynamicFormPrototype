import { DynamicField } from './DynamicField'
import { ListField } from './ListField'
import { OptionsField } from './OptionsField'
import { TextField } from './TextField'
import type { FormConfig, DynamicFieldConfig } from '../types/formConfig'
import type { OptionsState } from '../dynamicOptions'
import type { FormValues } from '../types/formRecord'

interface DynamicFormProps {
  config: FormConfig
  values: FormValues
  visibleDynamicFields: DynamicFieldConfig[]
  optionsState: OptionsState
  isStatic: boolean
  saving: boolean
  loadingDependencies: boolean
  loadingDependentOptions: boolean
  onChange: (key: string, value: string) => void
  onSubmit: () => void
}

/**
 * Renders configured base fields and applicable conditional fields using
 * existing reusable components. Supplies each API-backed list with its own
 * normalized options, loading state and error message rather than embedding a
 * category-specific dropdown. Delegates value changes and saving to the parent
 * component and preserves the original static and dynamic mode presentation.
 */
export function DynamicForm({
  config,
  values,
  visibleDynamicFields,
  optionsState,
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
          const state = optionsState[field.key]
          const options = field.dataSource ? state?.options ?? [] : undefined

          return (
            <ListField
              key={field.key}
              field={field}
              value={value}
              onChange={onChange}
              options={options}
              disabled={loadingDependentOptions || state?.disabled}
              loading={state?.loading}
              error={state?.error}
            />
          )
        }

        if (field.type === 'options') {
          return <OptionsField key={field.key} field={field} value={value} onChange={onChange} />
        }

        return null
      })}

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
