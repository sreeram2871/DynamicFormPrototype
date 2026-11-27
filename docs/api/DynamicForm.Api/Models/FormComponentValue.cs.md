# FormComponentValue.cs

Source: [FormComponentValue.cs](../../../../api/DynamicForm.Api/Models/FormComponentValue.cs). Baseline: `3d99ac6b9fbb07f7886b7f15dde33c8d44caebdc`.

## 1. Overview
Shared persisted representation of a reusable component instance or a grid-owned component row. Child values are stored as JSON; GridKey distinguishes standalone instances from grid rows.

## 2. Dependencies and consumers
No explicit imports. [AppDbContext](../../../../api/DynamicForm.Api/Data/AppDbContext.cs) maps FormComponentValues, ownership, indexes and JSON constraint. [FormRecord](FormRecord.cs.md) exposes ComponentValues. [RecordController](../../../../api/DynamicForm.Api/Controllers/RecordController.cs) loads and saves record/component state. [ComponentPersistence](../../../../api/DynamicForm.Api/Mapping/ComponentPersistence.cs) validates and applies standalone submissions and merges JSON. [GridPersistence](../../../../api/DynamicForm.Api/Mapping/GridPersistence.cs) validates and applies rows and maps grids. [FormRecordMapping](../../../../api/DynamicForm.Api/Mapping/FormRecordMapping.cs) maps standalone values and delegates grid DTO mapping.

## 3. Detailed breakdown (source order)
Public sealed class with ordinary auto-properties.
| Property | CLR initial value | What, why and how |
|---|---|---|
| Id: int | 0 | Convention row primary key. |
| TenantId: int | 0 | Owner; part of composite record FK and indexes. |
| FormRecordId: int | 0 | Owning record Id, explicitly assigned by persistence helpers. |
| ComponentKey: string | string.Empty | Metadata definition key; merge resets JSON if the definition changes. |
| InstanceKey: string | string.Empty | Stable standalone instance identifier or grid row ID; unique within tenant/record regardless of grid. |
| GridKey: string? | null | null means standalone, nonnull identifies grid ownership. |
| DisplayOrder: int | 0 | Grid row order; GridPersistence assigns index + 1 for submitted rows. |
| ValuesJson: string | "{}" | Serialized child field dictionary; persistence merges existing keys and submitted values. |

### Relational rules
Explicit table FormComponentValues. ComponentKey and InstanceKey required/max 100; GridKey max 100 and nullable; ValuesJson required. Unique index (TenantId, FormRecordId, InstanceKey), lookup index (TenantId, FormRecordId, GridKey, DisplayOrder). Composite FK (TenantId, FormRecordId) to FormRecord(TenantId, Id), Cascade delete. Check constraint CK_FormComponentValues_ValuesJson: ISJSON([ValuesJson]) = 1; this checks JSON validity, not child-field shape or business semantics.

### Standalone flow
ComponentPersistence.Apply iterates submitted list or empty; finds existing standalone instance by GridKey null and matching InstanceKey. If all submitted values are whitespace/null, removes existing row if present; otherwise creates row if absent and merges values. MergeValues deserializes existing dictionary only when ComponentKey matches, otherwise starts fresh; assigns submitted keys (including explicit null) and serializes. Omitted keys are retained when component definition unchanged.

### Grid flow
GridPersistence.Apply iterates submitted grids or empty, indexes existing rows of each grid by InstanceKey, removes rows absent in that grid's submitted rows, creates missing rows with GridKey and row ID, assigns DisplayOrder=index+1, then uses shared MergeValues. ToDtos groups only nonnull GridKey, sorts groups ordinally, then rows by DisplayOrder and InstanceKey ordinally. FormRecordMapping returns standalone values separately. Model itself does not validate JSON or resolve metadata.

## 4. Refactoring notes
No source change. The existing sealed class, namespace, properties, types, accessors, defaults, attributes, comments and formatting are retained byte-for-byte. There is no method logic to simplify safely; externalizing the explanation into this document avoids unnecessary entity changes.

## 5. Edge cases and gotchas
Empty GridKey is not the same as null; normal validation is external. InstanceKey uniqueness spans grids and standalone components. Omitted standalone components and omitted entire grids are not automatically removed by these loops. An explicitly submitted grid without rows can remove existing rows if validation permits. JSON may be syntactically valid but unsuitable for Dictionary<string,string?> deserialization; do not assume the SQL check validates dictionary shape. Grid row order is 1-based on save; CLR default is zero.

## 6. Future improvement suggestions (not implemented)
Typed JSON value objects, separate grid tables, normalization, stronger JSON shape constraints or ownership key changes would affect schema/architecture.

## 7. Verification
Original source blob retained. No EF model, migration, schema, DTO, controller or package change. Runtime build and database regression checks are pending; see [module review](README.md).
