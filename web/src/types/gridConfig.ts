import type { ComponentDefinition } from './componentConfig'

export interface GridColumn {
  key: string;
  label: string
}

export interface GridConfig {
  key: string
  label: string
  type: 'grid'
  componentKey: string
  required: boolean
  columns: GridColumn[]
}

export interface ResolvedGrid {
  instance: GridConfig
  definition: ComponentDefinition
}
