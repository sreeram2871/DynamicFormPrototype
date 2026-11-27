# gridRecord.ts

Source: [gridRecord.ts](../../../../web/src/types/gridRecord.ts). Baseline: `75f32f0aab2ab21878f4f88ae5f7e8803c99af19`.

## Overview
Defines grid row and collection transport contracts plus frontend grid-key-indexed state.

## Exported declarations (source order)
| Export | Properties / definition |
|---|---|
| GridRow | rowId: string; componentKey: string; values: Record<string, string \| null> |
| GridRecord | gridKey: string; rows: GridRow[] |
| GridValues | Record<string, GridRow[]> |

GridRow uses stable rowId and definition key, not database identity. GridRecord wraps rows for one grid. Array order carries row order; no displayOrder field in DTO. GridValues is the local dictionary indexed by grid key. Child dictionary keys map to nullable strings, not arbitrary JSON objects.

### Backend contract mapping
GridRow ↔ GridRowDto, GridRecord ↔ GridValueDto. Backend persists shared FormComponentValue records using InstanceKey for rowId, GridKey and DisplayOrder; those storage details are not extra DTO fields. GridValues is frontend-only.

## Dependencies and consumers
No imports. formRecord uses GridRecord for optional grids in response/save; formValues accepts GridValues and calls toGridPayload; gridValues.buildGridValues, toGridPayload, removeGridRow, validateGrids and saveLocalGridRow use these declarations.

## Refactoring decision
Added blank lines between GridRow, GridRecord and GridValues. No source token or type changes.

## Contract boundaries and edge cases
Empty submitted grid and omitted grid have different persistence behavior. Type aliases do not enforce ID format, uniqueness, order constraints, tenant ownership or required grid counts. Preserve nullable values and array ordering.

## Verification and deferred work
Static source comparison only. Build, lint, runtime tests and API calls not executed. Do not change optionality, nullability, discriminants or DTO names without separate approval. See [module checklist](README.md).
