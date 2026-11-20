import type { DynamicFieldConfig } from './formConfig'

export interface DynamicFieldValue {
  label: string
  type: string
  value: string | null
  format: string
}

export interface FormRecord {
  name: string
  category: string
  categoryId: number | null
  categoryDependentOptionId: number | null
  studentStatus: string
  priority: string
  dynamicFields: DynamicFieldValue[]
}

export interface SaveDynamicField {
  label: string
  value: string | null
}

export interface SaveRecordPayload {
  name: string
  category: string
  categoryId: number | null
  categoryDependentOptionId: number | null
  studentStatus: string
  priority: string
  dynamicFields: SaveDynamicField[]
}

export type FormValues = Record<string, string>
