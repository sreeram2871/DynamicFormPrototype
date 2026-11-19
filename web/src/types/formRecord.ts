// One entry in the API record's `dynamicFields` array.
export interface DynamicFieldValue {
  label: string
  type: string
  value: string | null
  format: string
}

// Matches the mandatory API response shape for GET/PUT /api/record: static fields as top-level
// properties, everything else inside `dynamicFields`.
export interface FormRecord {
  name: string
  category: string
  priority: string
  dynamicFields: DynamicFieldValue[]
}

export interface SaveDynamicField {
  label: string
  value: string | null
}

// Matches the API's SaveRecordDto shape for PUT /api/record.
export interface SaveRecordPayload {
  name: string
  category: string
  priority: string
  dynamicFields: SaveDynamicField[]
}

// Form state: every value is a string (empty string = no value) so inputs stay controlled.
// Keyed by static field names ("name"/"category"/"priority") and dynamic field labels (e.g. "expiryDate").
export type FormValues = Record<string, string>
