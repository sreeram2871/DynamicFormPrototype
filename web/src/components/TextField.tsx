import type { FieldProps } from './fieldProps'
import { RequiredMark } from './RequiredMark'
import { FieldError } from './FieldError'

/**
 * Displays a controlled text input using metadata for its identifier, label and
 * required state. Forwards changes through the shared form handler and renders
 * a field-specific validation message when supplied by the parent. Associates
 * the message with the input for accessibility without performing validation or
 * modifying application state directly.
 */
export function TextField({ field, value, onChange, validationError }: FieldProps) {
  return (
    <div className={validationError ? "field field-invalid" : "field"}>
      <label htmlFor={field.key}>
        {field.label}
        <RequiredMark required={field.required} />
      </label>
      <input
        id={field.key}
        type="text"
        value={value}
        required={field.required}
        aria-invalid={!!validationError}
        aria-describedby={validationError ? field.key + '-validation-error' : undefined}
        onChange={(e) => onChange(field.key, e.target.value)}
      />
      <FieldError fieldKey={field.key} message={validationError} />
    </div>
  )
}
