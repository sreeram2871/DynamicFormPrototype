import type { ComponentDefinition, FormItem, ResolvedComponent } from './componentConfig'

import type { ResolvedGrid } from './gridConfig'

// Static fields are described by form-config.json. Dynamic fields are loaded from SQL Server.
export type FieldType = 'text' | 'list' | 'options'

export interface FormField {
  key: string
  label: string
  type: FieldType
  required: boolean
  default: string | null
  options?: string[]
  dependsOn?: string[]
  dataSource?: ApiConfiguration
}

export interface CategoryOption {
  id: number
  name: string
}

export interface DependentOption {
  id: number
  parentCategoryId: number
  value: string
  label: string
  displayOrder: number
}

export interface PagedResponse<T> {
  items: T[]
  page: number
  limit: number
  total: number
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

export interface RawFormConfig {
  fields: FormItem[]
  componentDefinitions?: Record<string, ComponentDefinition>
  dynamicFields: DynamicFieldConfig[]
  controllingFields: string[]
}

export interface FormConfig {
  fields: FormField[]
  items?: FormItem[]
  components?: ResolvedComponent[]
  grids?: ResolvedGrid[]
  dynamicFields: DynamicFieldConfig[]
  controllingFields: string[]
  categories: CategoryOption[]
}

export interface FieldOption {
  value: string
  label: string
}

export interface ApiConfiguration {
  method: 'GET'
  apiCode?: string
  /** Legacy metadata; only known local option routes are accepted. */
  url?: string
  pathParameters?: Record<string, string>
  queryParameters?: Record<string, string>
  responseMapping: { items: string; value: string; label: string }
}

export interface FieldOptionsState {
  options: FieldOption[]
  loading: boolean
  disabled: boolean
  error?: string
}
