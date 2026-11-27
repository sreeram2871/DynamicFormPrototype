# CategoryDto.cs

Source: [Dtos/CategoryDto.cs](../../../../api/DynamicForm.Api/Dtos/CategoryDto.cs). Baseline: `6359dee41d56e0e00cd8dadb992fe7879183c24a`.

## 1. Overview
Read-only transport projection of a selectable category; does not expose tenant ownership, activation state or navigation collections.

## 2. Dependencies and consumers
No explicit imports. [Controllers/CategoriesController.cs](../../../../api/DynamicForm.Api/Controllers/CategoriesController.cs) constructs it in GetCategories; [Mapping/CategoryMapping.cs](../../../../api/DynamicForm.Api/Mapping/CategoryMapping.cs) provides an entity-to-DTO extension with the same projection (not used by the current list action). Returned inside [PagedResponseDto](PagedResponseDto.cs.md). Frontend counterpart: CategoryOption in [types/formConfig.ts](../../../../web/src/types/formConfig.ts); metadata-driven [api/formApi.ts](../../../../web/src/api/formApi.ts) reads the configured value and label properties.

## 3. Detailed breakdown (source order)
The file-scoped namespace is DynamicForm.Api.Dtos. The public sealed positional record declares its constructor and compiler-generated init-only properties in the listed order. It has no custom method bodies. Record equality is compiler-generated; collection-valued members are not automatically deep-copied or structurally compared.

| Constructor/property | JSON key | Purpose |
|---|---|---|
| Id: int | id | Stable Category.Id; clients can convert it to an option value string. |
| Name: string | name | Category.Name for display. |

GetCategories validates pagination, filters by current tenant and IsActive, counts matches, orders by Name, pages and projects new CategoryDto(category.Id, category.Name). GET /api/v1/categories, through gateway code GET_CATEGORIES, returns a page with items, page, limit and total. The DTO neither queries nor filters data itself.

## 4. Refactoring notes
Documentation only. The source record declarations, constructor parameter order, generated properties, types, nullability, default values, attributes and comments are unchanged. No method extraction or contract changes were justified.

## 5. Edge cases and gotchas
Id is distinct from Name; names can repeat across tenants. Nonnullable properties are a contract, not tenant authorization. An empty page is still a valid response. Preserve JSON names and constructor order; ASP.NET Core uses its existing web JSON defaults.

## 6. Future improvement suggestions (not implemented)
Introducing a richer category response, replacing numeric IDs, or exposing activation/tenant metadata would change the response contract.

## 7. Verification
Original source retained. Static repository comparison is the verification method for this documentation-only phase. Runtime build and contract regression tests have not been executed in this environment; see [module review](README.md).
