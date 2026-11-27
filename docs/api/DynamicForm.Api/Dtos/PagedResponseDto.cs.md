# PagedResponseDto.cs

Source: [Dtos/PagedResponseDto.cs](../../../../api/DynamicForm.Api/Dtos/PagedResponseDto.cs). Baseline: `6359dee41d56e0e00cd8dadb992fe7879183c24a`.

## 1. Overview
Generic envelope used by paginated categories, dependent options and conditional field metadata. Separates current page items from the total matching count.

## 2. Dependencies and consumers
No explicit imports; implicit SDK imports provide IReadOnlyList<T>. [Controllers/CategoriesController.cs](../../../../api/DynamicForm.Api/Controllers/CategoriesController.cs) returns PagedResponseDto<CategoryDto> and PagedResponseDto<DependentOptionDto>; [Controllers/ConfigController.cs](../../../../api/DynamicForm.Api/Controllers/ConfigController.cs) returns PagedResponseDto<DynamicFieldDefinitionDto>. Frontend PagedResponse<T> in [types/formConfig.ts](../../../../web/src/types/formConfig.ts) and pagination in [api/formApi.ts](../../../../web/src/api/formApi.ts) consume the envelope.

## 3. Detailed breakdown (source order)
The file-scoped namespace is DynamicForm.Api.Dtos. The public sealed positional record declares its constructor and compiler-generated init-only properties in the listed order. It has no custom method bodies. Record equality is compiler-generated; collection-valued members are not automatically deep-copied or structurally compared.

| Constructor/property | JSON key | Purpose |
|---|---|---|
| Items: IReadOnlyList<T> | items | Results for the requested page in controller-defined order. |
| Page: int | page | Requested one-based page number. |
| Limit: int | limit | Requested page size. |
| Total: int | total | Count of matching rows before Skip/Take. |

Both controllers validate page 1..1,000,000 and limit 1..100 (default 50). They count filtered rows, sort, Skip((page-1)*limit), Take(limit), materialize and create the envelope. The generic DTO does not enforce bounds or count consistency. getDependentFields accumulates pages until loaded count reaches total; configured option executor also checks shape, duplicates and pagination consistency and has a 1000-page bound.

## 4. Refactoring notes
Documentation only. The source record declarations, constructor parameter order, generated properties, types, nullability, default values, attributes and comments are unchanged. No method extraction or contract changes were justified.

## 5. Edge cases and gotchas
Total is not Items.Count. Requests beyond available items may return an empty list with a nonzero Total. IReadOnlyList prevents mutation through that interface but does not guarantee immutable underlying list. Count and page queries are distinct operations; concurrent data changes can affect consistency.

## 6. Future improvement suggestions (not implemented)
Cursor pagination, snapshot consistency, totalPages or changing page bounds would change existing API behavior.

## 7. Verification
Original source retained. Static repository comparison is the verification method for this documentation-only phase. Runtime build and contract regression tests have not been executed in this environment; see [module review](README.md).
