# DynamicFieldValue.cs

Source: [DynamicFieldValue.cs](../../../../api/DynamicForm.Api/Models/DynamicFieldValue.cs). Baseline: `3d99ac6b9fbb07f7886b7f15dde33c8d44caebdc`.

## 1. Overview
Persists a raw submitted dynamic field value for one form record and field definition. The source comment describes replacement of older fixed expiry date/time columns and distinguishes clearing a field (null) from a raw string value.

## 2. Dependencies and consumers
No explicit imports; existing source begins with a byte-order mark, preserved. [AppDbContext](../../../../api/DynamicForm.Api/Data/AppDbContext.cs) exposes DynamicFieldValues and relationships. [FormRecord](FormRecord.cs.md) has DynamicFieldValues collection. [DynamicFieldDefinition](DynamicFieldDefinition.cs.md) provides field metadata. [RecordController](../../../../api/DynamicForm.Api/Controllers/RecordController.cs) loads record with values and validates input. [FormRecordMapping](../../../../api/DynamicForm.Api/Mapping/FormRecordMapping.cs) creates/updates rows and reads them into DTOs.

## 3. Detailed breakdown (source order)
Public sealed entity; no methods or custom setters. Original comments document raw values and denormalized tenant ownership.
| Property | CLR initial value | What, why and how |
|---|---|---|
| Id: int | 0 | Convention primary key of saved value row. |
| FormRecordId: int | 0 | FK to FormRecord.Id; EF relationship fix-up supplies it when adding via the record navigation as in ApplyTo. |
| DynamicFieldDefinitionId: int | 0 | FK to definition Id; locates corresponding metadata and matches existing stored value. |
| TenantId: int | 0 | Denormalized owner identifier explicitly set by mapping; supports direct tenant filtering, but does not itself enforce ownership. |
| Value: string? | null | Raw client value, e.g. date/time strings; null means cleared. No parse, trim or normalization in setter. |

### Relational rules
Unique index (FormRecordId, DynamicFieldDefinitionId). FK FormRecordId to record Id, Cascade delete. FK DynamicFieldDefinitionId to definition Id, Restrict delete. Important: unlike component values and conditional dependencies, these configured FKs are single-column and do not include TenantId; the denormalized field is not a composite tenant FK.

### Save/read flow
RecordController includes DynamicFieldValues and obtains applicable definitions. FormRecordMapping.ApplyTo first assigns static fields; if includeDynamicFields is false returns immediately. Otherwise loops submitted dynamic fields (null list means empty), resolves applicable label by ordinal equality, skips non-applicable fields, finds existing value by definition ID or adds new value to navigation with tenant and definition ID, then assigns Value exactly. Hidden fields and omitted values remain in storage; there is no delete on null in this mapping. ToDto iterates supplied definitions and retrieves the first matching row's Value, yielding null if missing. Format/type come from definition, not value row.

## 4. Refactoring notes
No source change. The existing sealed class, namespace, properties, types, accessors, defaults, attributes, comments and formatting are retained byte-for-byte. There is no method logic to simplify safely; externalizing the explanation into this document avoids unnecessary entity changes.

## 5. Edge cases and gotchas
No row versus existing row with null can both map to null in response. Empty string is not automatically converted to null by this model. Raw date/time values are not DateTime properties. The entity does not guarantee tenant isolation by itself; existing application logic and database relationships must be understood. Removing hidden rows or normalizing data would change current behavior.

## 6. Future improvement suggestions (not implemented)
Composite tenant FK enforcement, typed value columns, explicit clear/delete semantics or stricter data normalization require schema/behavior review.

## 7. Verification
Original source blob retained. No EF model, migration, schema, DTO, controller or package change. Runtime build and database regression checks are pending; see [module review](README.md).
