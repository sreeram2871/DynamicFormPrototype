export interface ValidationField {
  key: string
  label: string
  required: boolean
  type: string
}

export type FieldErrors = Record<string, string>

export interface ValidationResult {
  isValid: boolean
  errors: FieldErrors
  firstInvalidField: string | null
}

export interface ApiProblemDetails {
  title?: string
  status?: number
  detail?: string
  code?: string
  errors?: Record<string, string[]>
  field?: string
}
