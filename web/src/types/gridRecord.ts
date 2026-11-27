export interface GridRow {
  rowId: string
  componentKey: string
  values: Record<string, string | null>
}

export interface GridRecord {
  gridKey: string
  rows: GridRow[]
}

export type GridValues = Record<string, GridRow[]>
