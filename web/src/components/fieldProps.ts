import type { FormField } from '../types/formConfig'

export interface FieldProps {
  field: FormField
  value: string
  onChange: (key: string, value: string) => void
}
