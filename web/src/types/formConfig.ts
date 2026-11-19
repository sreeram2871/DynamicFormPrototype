// Static fields are described by form-config.json. Dynamic fields come from SQL Server.
export type FieldType = 'text' | 'list' | 'options'

export interface FormField {
  key: string
  label: string
  type: FieldType
  required: boolean
  default: string | null
  options?: string[]
}

export interface DynamicFieldConfig {
  id: number
  label: string
  title: string
  type: string
  format: string
  required: boolean
  default: string | null
  options: string[] | null
  displayOrder: number
}

export interface FormConfig {
  fields: FormField[]
  dynamicFields: DynamicFieldConfig[]
  controllingFields: string[]
}