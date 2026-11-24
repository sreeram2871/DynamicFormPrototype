import { DynamicField } from './DynamicField'
import { FieldRenderer } from './FieldRenderer'
import { ComponentRenderer } from './ComponentRenderer'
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
 * Renders the base primitive fields, applicable SQL conditional fields and
 * reusable composite instances using their shared rendering contracts.
 * Supplies the current values, validation errors and option states to each
 * renderer, keeping component data local to the host form. Preserves save
 * guards, mode behaviour and clearly identifies component values that are not
 * persisted.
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
      {(config.items ?? config.fields).filter(item => item.type !== 'component').map(item => (
        <FieldRenderer key={item.key} field={item} values={values} optionsState={optionsState}
          fieldErrors={fieldErrors} saving={saving} onChange={onChange} />
      ))}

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

      {!!config.components?.length && (
        <section aria-label="Reusable components">
          <h2>Address Information</h2>
          <p className="muted">Component details are local only and will not be saved to the database. Reloading clears them.</p>
          {config.components.map(component => (
            <ComponentRenderer key={component.instance.key} component={component} values={values}
              optionsState={optionsState} fieldErrors={fieldErrors} saving={saving} onChange={onChange} />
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
