# FormRecord.cs

Source: [FormRecord.cs](../../../../api/DynamicForm.Api/Models/FormRecord.cs). Baseline: `3d99ac6b9fbb07f7886b7f15dde33c8d44caebdc`.

## 1. Overview
Main tenant-owned form record containing static field values and navigation collections for dynamic fields and reusable components/grid rows. Existing design is one record per tenant. Category text is retained for legacy/display compatibility while CategoryId is the stable relational selection.

## 2. Dependencies and consumers
Explicit using System.ComponentModel.DataAnnotations supplies Required. Implicit SDK imports supply List<T>. File-scoped DynamicForm.Api.Models namespace; existing byte-order mark preserved.
- [AppDbContext](../../../../api/DynamicForm.Api/Data/AppDbContext.cs): FormRecords DbSet, constraints and relationships.
- [RecordController](../../../../api/DynamicForm.Api/Controllers/RecordController.cs): loads current tenant record, validates and saves it; allocates Id using MaxAsync + 1 for a new record.
- [FormRecordMapping](../../../../api/DynamicForm.Api/Mapping/FormRecordMapping.cs): maps to FormRecordDto and applies SaveRecordDto.
- [ComponentPersistence](../../../../api/DynamicForm.Api/Mapping/ComponentPersistence.cs) and [GridPersistence](../../../../api/DynamicForm.Api/Mapping/GridPersistence.cs): manage related component values.
- [Category](Category.cs.md), [CategoryDependentOption](CategoryDependentOption.cs.md), [DynamicFieldValue](DynamicFieldValue.cs.md), [FormComponentValue](FormComponentValue.cs.md): relational dependencies.

## 3. Detailed breakdown (source order)
Existing comments distinguish static fields, dynamic values and category name/ID. Public sealed class with ordinary auto-properties.
| Property | CLR initial value | What, why and how |
|---|---|---|
| Id: int | 0 | Convention primary key, configured ValueGeneratedNever; new record controller assigns next Id. |
| TenantId: int | 0 | Tenant ownership, unique index ensures at most one stored record per tenant. |
| Name: string | string.Empty | Required static name; decorated Required; mapping assigns submitted name. |
| Category: string | string.Empty | Required readable legacy/display category text; controller normalizes from resolved active category. |
| CategoryId: int? | null | Optional stable category ID; composite FK with TenantId. |
| CategoryDependentOptionId: int? | null | Optional selected child ID; composite FK with tenant and category ID. |
| StudentStatus: string | "Yes" | Required static field; controlling value; EF max 20 and database default Yes. |
| Priority: string | string.Empty | Required static field and conditional controlling value. |
| DynamicFieldValues: List<DynamicFieldValue> | [] | Initialized mutable collection of saved dynamic values, EF relationship and mapping target. |
| ComponentValues: List<FormComponentValue> | [] | Initialized mutable collection shared by standalone components and grid rows. |

Required attributes are existing metadata, not executable validation in auto-setters; HTTP submission validation also uses DTO/controller rules.

### Relational rules
Id ValueGeneratedNever; StudentStatus max 20, required, DB default Yes; unique TenantId; alternate key (TenantId, Id) named AK_FormRecords_TenantId_Id. FK (TenantId, CategoryId) → Category(TenantId, Id), Restrict. FK (TenantId, CategoryId, CategoryDependentOptionId) → CategoryDependentOption(TenantId, ParentCategoryId, Id), Restrict. DynamicFieldValues use FormRecordId single-column FK, Cascade. ComponentValues use composite FK (TenantId, FormRecordId), Cascade.

### Current lifecycle
GET current record → controller gets tenant → Includes both navigation collections and finds record by tenant → mapping returns static data, metadata-based dynamic values, standalone components and grouped grids. PUT resolves active category by ID or name and validates child membership, loads existing record with both collections or allocates new ID, determines applicable fields, validates submission, uses ApplyTo and component/grid persistence, saves changes and maps response. Static mode skips dynamic value updates in ApplyTo. No application business logic is implemented within the model itself.

## 4. Refactoring notes
No source change. The existing sealed class, namespace, properties, types, accessors, defaults, attributes, comments and formatting are retained byte-for-byte. There is no method logic to simplify safely; externalizing the explanation into this document avoids unnecessary entity changes.

## 5. Edge cases and gotchas
Unique index means at most one persisted row per tenant, not guaranteed one. Id generation is external and Max+1 has potential concurrency concerns; not changed. Category text and ID serve distinct roles; nullable IDs preserve existing optionality. Required attributes do not prevent setting an empty string in CLR code. Navigation initialization is not proof that data has been eagerly loaded. Hidden dynamic values are retained by mapping; deletion of a record cascades to children.

## 6. Future improvement suggestions (not implemented)
Database-generated IDs, domain invariants, optimistic concurrency, multiple records per tenant or moving static data to generic metadata would alter behavior or schema.

## 7. Verification
Original source blob retained. No EF model, migration, schema, DTO, controller or package change. Runtime build and database regression checks are pending; see [module review](README.md).
