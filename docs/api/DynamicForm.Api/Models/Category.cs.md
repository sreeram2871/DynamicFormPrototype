# Category.cs

Source: [Category.cs](../../../../api/DynamicForm.Api/Models/Category.cs). Baseline: `3d99ac6b9fbb07f7886b7f15dde33c8d44caebdc`.

## 1. Overview
Represents one tenant-owned category selectable in the form. The readable name and stable integer ID support both category lists and legacy/display values. This entity represents persisted data; it does not load options, validate a request or render a dropdown.

## 2. Dependencies and consumers
No explicit using statements; implicit SDK imports provide List<T> and string. The file-scoped namespace is DynamicForm.Api.Models. The navigation property refers to CategoryDependentOption in the same namespace.
- [AppDbContext](../../../../api/DynamicForm.Api/Data/AppDbContext.cs): Categories DbSet and relational configuration.
- [CategoriesController](../../../../api/DynamicForm.Api/Controllers/CategoriesController.cs): active tenant categories and parent validation.
- [RecordController](../../../../api/DynamicForm.Api/Controllers/RecordController.cs): resolves a submitted ID or legacy name to an active category and normalizes the saved selection.
- [CategoryMapping](../../../../api/DynamicForm.Api/Mapping/CategoryMapping.cs): maps Id and Name to CategoryDto; CategoriesController also projects directly to the DTO.
- [ComponentApiOptions](../../../../api/DynamicForm.Api/Mapping/ComponentApiOptions.cs): queries active categories for reusable component validation.
- [CategoryDependentOption](CategoryDependentOption.cs.md) and [FormRecord](FormRecord.cs.md): relational dependents.

## 3. Detailed breakdown (source order)
The public sealed class cannot be inherited. All members are ordinary public auto-properties, with no custom getter/setter logic.
| Property | CLR initial value | What, why and how |
|---|---|---|
| Id: int | 0 | EF convention primary key; stable selection identifier returned by category APIs. |
| TenantId: int | 0 | Tenant ownership; callers explicitly filter it and composite relationships use it. |
| Name: string | string.Empty | Readable category label; API projects this with Id; record saves normalize the name from the resolved entity. |
| IsActive: bool | true | Controls eligibility in existing queries. Inactive rows are excluded by category/record/component option lookups. |
| DependentOptions: List<CategoryDependentOption> | [] | Mutable initialized collection navigation; supports one-to-many relationship and EF relationship fix-up; initializer avoids an initially null collection. |

### Relational rules defined outside the class
AppDbContext exposes Categories, requires Name with maximum length 200, sets database default true for IsActive, adds unique (TenantId, Name), and alternate key (TenantId, Id) named AK_Categories_TenantId_Id. Child option FK (TenantId, ParentCategoryId) points to that key, with Restrict deletion. FormRecord also references this key through its nullable CategoryId, with Restrict deletion.

### Execution path
Category list request → gateway → CategoriesController.GetCategories → tenant/active filtered Categories query → CategoryDto(Id, Name) → response. During record save, RecordController resolves the active tenant category by CategoryId when supplied, otherwise by Category name, validates any selected dependent option and normalizes the submitted category. The entity is not itself an HTTP response contract.

## 4. Refactoring notes
No source change. The existing sealed class, namespace, properties, types, accessors, defaults, attributes, comments and formatting are retained byte-for-byte. There is no method logic to simplify safely; externalizing the explanation into this document avoids unnecessary entity changes.

## 5. Edge cases and gotchas
An empty string initializer does not make a valid category name; required/max length and application rules are external. CLR TenantId=0 does not authorize a tenant. Name equality/uniqueness follows SQL Server collation, not necessarily ordinal comparison. The initialized collection does not guarantee related rows were loaded. Deactivation differs from deletion: existing references can remain, while active-only selection queries exclude the row. Category names can exist in different tenants.

## 6. Future improvement suggestions (not implemented)
Domain constructors, immutable properties, automatic tenant filters, soft-delete abstractions or name normalization would alter construction/query behavior or architecture and are deferred.

## 7. Verification
Original source blob retained. No EF model, migration, schema, DTO, controller or package change. Runtime build and database regression checks are pending; see [module review](README.md).
