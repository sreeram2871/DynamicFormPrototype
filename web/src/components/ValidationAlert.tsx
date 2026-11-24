import type { FieldErrors } from '../types/validation'

/**
 * Displays a single accessible validation summary when one or more currently
 * applicable fields fail validation. Reports the number of invalid fields and
 * lists their messages so users can identify required corrections before
 * retrying a save. Receives already evaluated errors and does not perform
 * validation, change values or submit any network request.
 */
export function ValidationAlert({ errors }: { errors: FieldErrors }) {
  const messages = Object.values(errors)
  if (!messages.length) return null
  return (
    <div className="notice error validation-alert" role="alert" tabIndex={-1}>
      <strong>Validation failed</strong>
      <p>Please correct {messages.length} highlighted {messages.length === 1 ? 'field' : 'fields'} before saving.</p>
      <ul>{messages.map((message, index) => <li key={index}>{message}</li>)}</ul>
    </div>
  )
}
