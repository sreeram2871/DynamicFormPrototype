import type { SavedAttachment } from './attachment'
import type { GridRecord } from './gridRecord'

export interface DynamicFieldValue {
  label: string
  type: string
  value: string | null
  format: string
}

export interface ComponentValue {
  componentKey: string
  instanceKey: string
  values: Record<string, string | null>
}

export interface FormRecord {
  name: string
  category: string
  categoryId: number | null
  categoryDependentOptionId: number | null
  studentStatus: string
  priority: string
  dynamicFields: DynamicFieldValue[]
  components?: ComponentValue[]
  grids?: GridRecord[]
  attachments?: SavedAttachment[]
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
  components?: ComponentValue[]
  grids?: GridRecord[]
}

export type FormValues = Record<string, string>
