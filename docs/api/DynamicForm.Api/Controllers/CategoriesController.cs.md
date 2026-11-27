# CategoriesController.cs

Source: [CategoriesController.cs](../../../../api/DynamicForm.Api/Controllers/CategoriesController.cs). Baseline: `ea7dfdf1360ba775c8b63854729f23277d4283ea`.

## 1. Overview
Serves paginated active categories and cascading child options for the current tenant. Both actions are read-only. Controller is public sealed, derives ControllerBase, uses ApiController and route api/v1/categories. Primary constructor receives AppDbContext db. DefaultPageSize=50, MaximumPageSize=100.

## 2. Dependencies and consumers
EF Core for asynchronous queries, DynamicForm.Api.Data for context, Dtos for response records, Middleware for GetTenantId, ASP.NET Core MVC for routes, action results and ProblemDetails. Gateway codes GET_CATEGORIES and GET_DEPENDENT_OPTIONS target the versioned routes. React consumes paged metadata-driven choices. See [context](../Data/AppDbContext.cs.md) and [category DTO](../Dtos/CategoryDto.cs.md).

## 3. Detailed source breakdown
### GetCategories
Signature: public async Task<ActionResult<PagedResponseDto<CategoryDto>>> GetCategories([FromQuery] int page = 1, [FromQuery] int limit = DefaultPageSize, CancellationToken cancellationToken = default).
GET /api/v1/categories. Produces 200 PagedResponseDto<CategoryDto> and 400 ProblemDetails.
1. TryValidatePaging; invalid returns BadRequest before querying.
2. Get tenant ID from HttpContext; build AsNoTracking category query with TenantId and IsActive filters.
3. CountAsync before page restriction, forwarding cancellation token.
4. Order by Name, Skip((page-1)*limit), Take(limit), project Id and Name directly into CategoryDto, materialize ToListAsync.
5. Return Ok with items, requested page, requested limit and total count. An empty result is a valid page.

### GetDependentOptions
Signature: public async Task<ActionResult<PagedResponseDto<DependentOptionDto>>> GetDependentOptions(int parentCategoryId, [FromQuery] int page = 1, [FromQuery] int limit = DefaultPageSize, CancellationToken cancellationToken = default).
GET /api/v1/categories/{parentCategoryId:int}/dependent-options. Produces 200, 400, 404.
1. Validate pagination first; invalid page/limit wins over other action-level errors.
2. Reject parentCategoryId <= 0 with 400 INVALID_CATEGORY_ID, title "Invalid category identifier", detail "Parent category ID must be a positive integer."
3. Resolve tenant; AnyAsync on Categories.AsNoTracking checks active parent with exact ID and tenant.
4. Missing/inactive/other-tenant parent returns 404 CATEGORY_NOT_FOUND, title "Category not found", detail "The category does not exist for the current tenant."
5. Query active CategoryDependentOptions for same tenant and parent with AsNoTracking. CountAsync then order by DisplayOrder, ThenBy OptionLabel, Skip and Take, project Id, ParentCategoryId, OptionValue, OptionLabel, DisplayOrder in that order into DependentOptionDto.
6. Return Ok page envelope. No child entries is a valid empty page for an existing active parent.

### TryValidatePaging
Private static bool TryValidatePaging(int page, int limit, out ProblemDetails? problem). Initially assigns null. Returns true only when page 1..1,000,000 and limit 1..100 inclusive. Otherwise constructs ProblemDetails with Type https://example.invalid/problems/invalid-pagination, title "Invalid pagination parameters", Status 400, detail interpolating MaximumPageSize and Extensions["code"]="INVALID_PAGINATION", then returns false. No explicit Instance assignment in this helper.

### CreateProblem
Private instance ProblemDetails CreateProblem(int status, string title, string detail, string code). Constructs Type from https://example.invalid/problems/ plus lowercase invariant code with underscores replaced by hyphens; copies status/title/detail; assigns Instance=HttpContext.Request.Path and original code extension. Does not write a response itself. MVC action result determines status.


## 4. Refactoring changes
No source change. Existing direct SQL projection, paging guards, query ordering and response construction remain intact.

## 5. Edge cases and gotchas
The :int route constraint can reject noninteger route values before action invocation. Model binding/middleware can return errors before action logic. Total and items are separate SQL queries, not a snapshot guarantee. Ordering has no added ID tie-breaker; SQL collation determines text ordering. Category DTO omits tenant and active status. Tenant resolution is identification rather than authentication.

## 6. Deferred improvements (not implemented)
Centralizing paging/problem helpers, changing sort tie-breakers, adopting cursor pagination or calling CategoryMapping in SQL projection could affect behavior or EF translation; not applied.

## 7. Verification
Static source comparison against baseline. Runtime build, HTTP and database regression tests were not executed here. See [module checklist](README.md).
