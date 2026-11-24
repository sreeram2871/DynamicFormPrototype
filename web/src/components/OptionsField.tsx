import type { FieldProps } from './fieldProps'
import { RequiredMark } from './RequiredMark'
import { FieldError } from './FieldError'

/**
 * Displays a metadata-defined radio group and forwards the selected option
 * using the field key. Adds validation styling and an accessible description to
 * each choice when a field error is supplied, while preserving existing
 * required indicators. Delegates validation decisions to the shared utility and
 * keeps error rendering consistent with other controls.
 */
export function OptionsField({ field, value, onChange, validationError }: FieldProps) {
  return (
    <fieldset className={validationError ? "field field-invalid" : "field"}>
      <legend>
        {field.label}
        <RequiredMark required={field.required} />
      </legend>
      <div className="radio-group">
        {(field.options ?? []).map((option) => (
          <label key={option} className="radio">
            <input
              type="radio"
              name={field.key}
              value={option}
              checked={value === option}
              required={field.required}
              aria-invalid={!!validationError}
              aria-describedby={validationError ? field.key + '-validation-error' : undefined}
              onChange={(e) => onChange(field.key, e.target.value)}
            />
            {option}
          </label>
        ))}
      </div>
      <FieldError fieldKey={field.key} message={validationError} />
    </fieldset>
  )
}
