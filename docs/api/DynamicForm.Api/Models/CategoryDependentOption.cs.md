# CategoryDependentOption.cs

Source: [CategoryDependentOption.cs](../../../../api/DynamicForm.Api/Models/CategoryDependentOption.cs). Baseline: `3d99ac6b9fbb07f7886b7f15dde33c8d44caebdc`.

## 1. Overview
Tenant-owned child option for a particular category, used by cascading dropdowns and reusable component option validation. A row carries stable identity, stored option value, display label, order and activation state.

## 2. Dependencies and consumers
File-scoped DynamicForm.Api.Models namespace; no explicit imports. [Category](Category.cs.md) exposes the child collection. [AppDbContext](../../../../api/DynamicForm.Api/Data/AppDbContext.cs) defines CategoryDependentOptions and keys. [CategoriesController.GetDependentOptions](../../../../api/DynamicForm.Api/Controllers/CategoriesController.cs) validates parent and returns paginated DependentOptionDto projections. [RecordController](../../../../api/DynamicForm.Api/Controllers/RecordController.cs) checks submitted option ownership/active state. [ComponentApiOptions](../../../../api/DynamicForm.Api/Mapping/ComponentApiOptions.cs) queries dependent options for component validation. [FormRecord](FormRecord.cs.md) references the selected option.

## 3. Detailed breakdown (source order)
Public sealed class; no methods or custom accessors.
| Property | CLR initial value | What, why and how |
|---|---|---|
| Id: int | 0 | Convention primary key and stable option identifier used by the frontend's configured response mapping and saved record. |
| TenantId: int | 0 | Ownership field used in queries and composite FK. |
| ParentCategoryId: int | 0 | Identifies parent Category.Id within TenantId; filters cascading choices. |
| OptionValue: string | string.Empty | Configured business value; unique per tenant and parent in EF model. Distinct from numeric Id. |
| OptionLabel: string | string.Empty | Display text projected as dependent option label. |
| DisplayOrder: int | 0 | Sort value used by dependent option listing. |
| IsActive: bool | true | Active eligibility flag used in existing queries. |

### Relational rules
OptionValue required/max 100; OptionLabel required/max 200; IsActive database default true. Alternate key (TenantId, ParentCategoryId, Id) named AK_CategoryDependentOptions_Tenant_Parent_Id. Unique index (TenantId, ParentCategoryId, OptionValue); nonunique lookup index (TenantId, ParentCategoryId, IsActive, DisplayOrder). Composite FK (TenantId, ParentCategoryId) references Category(TenantId, Id), Restrict. FormRecord references (TenantId, CategoryId, CategoryDependentOptionId) to this alternate key, Restrict; no child-to-parent navigation is declared in the model.

### Execution path
A category selection supplies parentCategoryId to the configured Gateway operation GET_DEPENDENT_OPTIONS. Business controller checks positive parent ID and active parent for current tenant, filters active child rows by tenant/parent, orders and pages the result, and projects DTOs. Save validates the submitted child ID belongs to that active selected parent and tenant. The model does not perform this validation itself.

## 4. Refactoring notes
No source change. The existing sealed class, namespace, properties, types, accessors, defaults, attributes, comments and formatting are retained byte-for-byte. There is no method logic to simplify safely; externalizing the explanation into this document avoids unnecessary entity changes.

## 5. Edge cases and gotchas
Id, OptionValue and OptionLabel have different roles. Same OptionValue can occur under a different parent or tenant. Inactive children do not become deleted rows. Parent membership is enforced by composite relationships and caller checks, not by setters. DisplayOrder can tie; consumers define further ordering. Zero and empty CLR defaults are not validated on object construction.

## 6. Future improvement suggestions (not implemented)
A typed value object, unique display ordering or lifecycle rules for inactive selections would change behavior/schema and require approval.

## 7. Verification
Original source blob retained. No EF model, migration, schema, DTO, controller or package change. Runtime build and database regression checks are pending; see [module review](README.md).
