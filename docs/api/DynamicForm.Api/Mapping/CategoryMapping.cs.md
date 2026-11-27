# CategoryMapping.cs

Source: [CategoryMapping.cs](../../../../api/DynamicForm.Api/Mapping/CategoryMapping.cs). Baseline: `f54cfa42762475f8f040d49259c6c5dd87619009`.

## 1. Overview
Maps a Category entity into a transport DTO containing only its ID and display name.

## 2. Dependencies and consumers
DynamicForm.Api.Dtos supplies CategoryDto; DynamicForm.Api.Models supplies Category. Internal static class in DynamicForm.Api.Mapping. The inspected CategoriesController.GetCategories currently projects directly into new CategoryDto rather than calling this extension. Retained for compatibility; no claim of exhaustive unused-code detection.

## 3. Detailed source breakdown
### ToDto(this Category category)
Public static extension method returns CategoryDto. Target-typed new(category.Id, category.Name) constructs the positional record in its declared order. No query, mutation, allocation beyond DTO construction, filtering, validation, string transformation or asynchronous work. Entity ownership and active-state checks belong to callers. A null category is not handled. The output excludes TenantId, IsActive and navigation properties. See [CategoryDto](../Dtos/CategoryDto.cs.md) and [Category model](../Models/Category.cs.md).

## 4. Refactoring changes
No source change; the concise expression-bodied method is already readable.

## 5. Edge cases and gotchas
The DTO's Id differs from display Name. Tenant isolation is not enforced by this mapper. Calling it on a null entity would fail.

## 6. Deferred improvements (not implemented)
Removing the extension or replacing direct EF projections requires an exhaustive consumer and query translation review.

## 7. Verification
Static comparison against baseline; runtime build, database and HTTP checks not executed here. See [module checklist](README.md).
