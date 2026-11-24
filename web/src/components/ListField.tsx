import type { FieldProps } from './fieldProps'
import { RequiredMark } from './RequiredMark'
import { FieldError } from './FieldError'

/**
 * Displays a metadata-defined list with static options or API-loaded results,
 * including independent loading and error states. Receives a separate
 * validation message to highlight invalid selections without confusing them
 * with failed option requests. Preserves existing required indicators and
 * disabled behaviour, forwards changes to the parent and associates validation
 * messages with the control.
 */
export function ListField({ field, value, onChange, options, disabled, loading, error, validationError }: FieldProps) {
  const selectOptions = options ?? (field.options ?? []).map((option) => ({
    value: option,
    label: option,
  }))

  return (
    <div className={validationError ? "field field-invalid" : "field"}>
      <label htmlFor={field.key}>
        {field.label}
        <RequiredMark required={field.required} />
      </label>
      <select
        id={field.key}
        value={value}
        required={field.required}
        aria-invalid={!!validationError}
        aria-describedby={validationError ? field.key + '-validation-error' : undefined}
        disabled={disabled || loading}
        onChange={(event) => onChange(field.key, event.currentTarget.value)}
      >
        <option value="">{loading ? "Loading options..." : disabled ? "Options unavailable" : "Select..."}</option>
        {selectOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <small className="error" role="alert">{error}</small>}
      {!loading && !error && options && options.length === 0 && <small className="muted">No options available.</small>}
      <FieldError fieldKey={field.key} message={validationError} />
    </div>
  )
}
