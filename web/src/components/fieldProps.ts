import type { FormField } from '../types/formConfig'

export interface SelectOption {
  value: string
  label: string
}

export interface FieldProps {
  field: FormField
  value: string
  onChange: (key: string, value: string) => void
  options?: SelectOption[]
  disabled?: boolean
  loading?: boolean
  error?: string
  validationError?: string
}
