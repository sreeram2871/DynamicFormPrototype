/**
 * Renders a field-specific validation message using a stable identifier shared
 * with the corresponding input's accessibility description. Omits markup when
 * no validation error exists, ensuring pristine and corrected fields remain
 * visually unchanged. Keeps the error presentation independent of business
 * rules, request handling and field type so all reusable controls can share it.
 */
export function FieldError({ fieldKey, message }: { fieldKey: string; message?: string }) {
  return message ? <small id={fieldKey + '-validation-error'} className="field-error">{message}</small> : null
}
