import { DynamicField } from './DynamicField'
import { ListField } from './ListField'
import { OptionsField } from './OptionsField'
import { TextField } from './TextField'
import { ValidationAlert } from './ValidationAlert'
import type { FieldErrors } from '../types/validation'
import type { FormConfig, DynamicFieldConfig } from '../types/formConfig'
import type { OptionsState } from '../dynamicOptions'
import type { FormValues } from '../types/formRecord'

interface DynamicFormProps {
  config: FormConfig
  values: FormValues
  visibleDynamicFields: DynamicFieldConfig[]
  optionsState: OptionsState
  fieldErrors: FieldErrors
  isStatic: boolean
  saving: boolean
  loadingDependencies: boolean
  loadingDependentOptions: boolean
  onChange: (key: string, value: string) => void
  onSubmit: () => void
}

/**
 * Renders configured base fields and currently applicable conditional fields
 * while keeping each field's API option state separate from validation errors.
 * Displays the shared validation summary above the form and supplies each
 * reusable control with its own error message. Delegates changes and save
 * requests to the application and preserves static mode behaviour.
 */
export function DynamicForm({
  config,
  values,
  visibleDynamicFields,
  optionsState,
  fieldErrors,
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
      <ValidationAlert errors={fieldErrors} />
      {config.fields.map((field) => {
        const value = values[field.key] ?? ''

        if (field.type === 'text') {
          return <TextField key={field.key} field={field} value={value} onChange={onChange} validationError={fieldErrors[field.key]} />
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
              validationError={fieldErrors[field.key]}
              options={options}
              disabled={saving || state?.disabled}
              loading={state?.loading}
              error={state?.error}
            />
          )
        }

        if (field.type === 'options') {
          return <OptionsField key={field.key} field={field} value={value} onChange={onChange} validationError={fieldErrors[field.key]} />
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
              validationError={fieldErrors[field.label]}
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
