// Static fields (Name, Category, Priority) are rendered directly in DynamicForm, not looped over.
export type FieldType = 'text' | 'list' | 'options'

export interface FormField {
  key: string
  label: string
  type: FieldType
  required: boolean
  default: string | null
  options?: string[]
}

// Describes one entry the API can return inside a record's `dynamicFields` array. `label` matches
// the API's field identifier (e.g. "expiryDate") and doubles as the form-state key; `title` is the
// human-readable text shown in the UI. `type` selects the renderer in DynamicField, and `format`
// tells that renderer how to interpret the value (e.g. "yyyy-mm-dd", "hh-mm-ss").
export interface DynamicFieldConfig {
  label: string
  title: string
  type: string
  format: string
  required: boolean
  default: string | null
}

export interface FormConfig {
  fields: FormField[]
  dynamicFields: DynamicFieldConfig[]
}
