# GridValueDto.cs

Source: [Dtos/GridValueDto.cs](../../../../api/DynamicForm.Api/Dtos/GridValueDto.cs). Baseline: `6359dee41d56e0e00cd8dadb992fe7879183c24a`.

## 1. Overview
Declares two records for ordered grid submission and retrieval: GridRowDto for a component-backed row and GridValueDto for a grid's collection.

## 2. Dependencies and consumers
No explicit imports; implicit SDK imports provide List<T> and Dictionary<TKey,TValue>. Referenced by [SaveRecordDto](SaveRecordDto.cs.md) and [FormRecordDto](FormRecordDto.cs.md). [Mapping/GridPersistence.cs](../../../../api/DynamicForm.Api/Mapping/GridPersistence.cs) validates, applies and projects grid DTOs; [Mapping/ComponentPersistence.cs](../../../../api/DynamicForm.Api/Mapping/ComponentPersistence.cs) validates and merges child values for grid rows; [Mapping/FormRecordMapping.cs](../../../../api/DynamicForm.Api/Mapping/FormRecordMapping.cs) delegates grid projection. [Controllers/RecordController.cs](../../../../api/DynamicForm.Api/Controllers/RecordController.cs) invokes validation and persistence. Frontend GridRow and GridRecord: [types/gridRecord.ts](../../../../web/src/types/gridRecord.ts).

## 3. Detailed breakdown (source order)
The file-scoped namespace is DynamicForm.Api.Dtos. The public sealed positional record declares its constructor and compiler-generated init-only properties in the listed order. It has no custom method bodies. Record equality is compiler-generated; collection-valued members are not automatically deep-copied or structurally compared.

### GridRowDto
| Constructor/property | JSON key | Purpose |
|---|---|---|
| RowId: string | rowId | Stable row ID, persisted as InstanceKey. |
| ComponentKey: string | componentKey | Grid row's configured component definition. |
| Values: Dictionary<string,string?> | values | Child field dictionary; null values are permitted. |

### GridValueDto
| Constructor/property | JSON key | Purpose |
|---|---|---|
| GridKey: string | gridKey | Configured grid identity, persisted as GridKey. |
| Rows: List<GridRowDto> | rows | Complete ordered row collection for this explicitly submitted grid. |

GridPersistence validates trusted grid identity, duplicate grids, nonnull rows, required grid rules (including omitted required grids), row count <=100, row identifier format and length, unique IDs across submitted grids, reserved standalone IDs, matching ComponentKey and values, and stored ownership collisions. Child field validation delegates to ComponentPersistence. Apply removes rows absent from each submitted grid, creates missing rows, sets DisplayOrder=index+1 and merges values. Omitted whole grids are not applied. ToDtos groups nonnull GridKey, orders groups ordinally and rows by DisplayOrder then InstanceKey, deserializes stored JSON and creates GridRowDto/GridValueDto. DTO does not carry DisplayOrder; list order represents it.

## 4. Refactoring notes
Documentation only. The source record declarations, constructor parameter order, generated properties, types, nullability, default values, attributes and comments are unchanged. No method extraction or contract changes were justified.

## 5. Edge cases and gotchas
Null Rows is different from empty list; empty required grid is rejected. Omitted grid is not automatically deleted; explicitly empty optional grid can clear rows. RowId is not database primary key. Values null dictionary and null entries differ. Identifiers and ownership are checked by helpers rather than record constructors. Record equality is not deep collection equality.

## 6. Future improvement suggestions (not implemented)
Adding row version, explicit display order, patch-style grid updates or separate grid persistence contracts would change API semantics.

## 7. Verification
Original source retained. Static repository comparison is the verification method for this documentation-only phase. Runtime build and contract regression tests have not been executed in this environment; see [module review](README.md).
