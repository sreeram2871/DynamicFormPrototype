# DependentOptionDto.cs

Source: [Dtos/DependentOptionDto.cs](../../../../api/DynamicForm.Api/Dtos/DependentOptionDto.cs). Baseline: `6359dee41d56e0e00cd8dadb992fe7879183c24a`.

## 1. Overview
Transport representation of a child option belonging to a selected parent category; returned by the cascading dropdown endpoint.

## 2. Dependencies and consumers
No explicit imports. [Controllers/CategoriesController.cs](../../../../api/DynamicForm.Api/Controllers/CategoriesController.cs) projects CategoryDependentOption entities into this DTO. [PagedResponseDto](PagedResponseDto.cs.md) wraps results. Frontend DependentOption lives in [types/formConfig.ts](../../../../web/src/types/formConfig.ts); configured API option mapping is in [api/formApi.ts](../../../../web/src/api/formApi.ts).

## 3. Detailed breakdown (source order)
The file-scoped namespace is DynamicForm.Api.Dtos. The public sealed positional record declares its constructor and compiler-generated init-only properties in the listed order. It has no custom method bodies. Record equality is compiler-generated; collection-valued members are not automatically deep-copied or structurally compared.

| Constructor/property | JSON key | Purpose |
|---|---|---|
| Id: int | id | Stable identifier of child option; configured UI uses it as option value. |
| ParentCategoryId: int | parentCategoryId | Parent category identifier. |
| Value: string | value | Stored OptionValue, not necessarily the numeric selection ID. |
| Label: string | label | Stored OptionLabel for display. |
| DisplayOrder: int | displayOrder | Stored sort order. |

GET /api/v1/categories/{parentCategoryId}/dependent-options (gateway GET_DEPENDENT_OPTIONS) checks pagination, positive parent ID and active tenant parent. It filters active options by tenant/parent, orders by DisplayOrder then OptionLabel, counts and pages; the projection passes Id, ParentCategoryId, OptionValue, OptionLabel, DisplayOrder in that order. Invalid parent returns 400 or 404 through the controller, not a special DTO instance.

## 4. Refactoring notes
Documentation only. The source record declarations, constructor parameter order, generated properties, types, nullability, default values, attributes and comments are unchanged. No method extraction or contract changes were justified.

## 5. Edge cases and gotchas
Value and Id are distinct; changing frontend value mapping would alter selection behavior. Equal DisplayOrder uses label ordering. DTO carries no tenant field and cannot prove parent ownership by itself. Parent and child active status are enforced by queries, not the record.

## 6. Future improvement suggestions (not implemented)
Removing Value, changing sort semantics or embedding a full parent object would change contracts or behavior.

## 7. Verification
Original source retained. Static repository comparison is the verification method for this documentation-only phase. Runtime build and contract regression tests have not been executed in this environment; see [module review](README.md).
