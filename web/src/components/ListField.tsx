import type { FieldProps } from './fieldProps'
import { RequiredMark } from './RequiredMark'

/**
 * Displays a metadata-defined list using either static options or normalized API
 * results supplied by the form. Reflects loading, disabled and error states for
 * the individual field and forwards selected values through the shared change
 * handler. Keeps the existing required marker and provides an empty-state
 * message when no configured options are available.
 */
export function ListField({ field, value, onChange, options, disabled, loading, error }: FieldProps) {
  const selectOptions = options ?? (field.options ?? []).map((option) => ({
    value: option,
    label: option,
  }))

  return (
    <div className="field">
      <label htmlFor={field.key}>
        {field.label}
        <RequiredMark required={field.required} />
      </label>
      <select
        id={field.key}
        value={value}
        required={field.required}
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
    </div>
  )
}
