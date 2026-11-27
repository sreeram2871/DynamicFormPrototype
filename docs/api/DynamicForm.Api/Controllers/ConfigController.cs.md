# ConfigController.cs

Source: [ConfigController.cs](../../../../api/DynamicForm.Api/Controllers/ConfigController.cs). Baseline: `ea7dfdf1360ba775c8b63854729f23277d4283ea`.

## 1. Overview
Delivers trusted JSON form metadata plus tenant-specific definitions, and resolves active conditional rules for a selected controlling field. Public sealed ControllerBase with ApiController and api/config route; primary constructor receives IWebHostEnvironment environment and AppDbContext db. DefaultPageSize=50, MaximumPageSize=100.

## 2. Dependencies and consumers
System.Text.Json; EF Core; Data, Dtos, Mapping and Middleware; ASP.NET Core MVC and hosting. Reads Config/form-config.json under environment.ContentRootPath. Uses GridMetadataValidator and DynamicFieldDefinitionMapping.ToDto. Gateway codes GET_FORM_CONFIG and GET_CONDITIONAL_FIELDS target versioned aliases; see [mapping docs](../Mapping/README.md) and [DTO docs](../Dtos/README.md).

## 3. Detailed source breakdown
### Get(CancellationToken cancellationToken)
Public async Task<ActionResult<FormConfigDto>>. GET /api/config, /api/form/config and /api/v1/form-configurations. ProducesResponseType attributes advertise 200/400; explicit configuration checks can return 500.
1. Resolve current tenant from middleware.
2. using var document = await ReadFormConfigurationAsync; obtain RootElement. GridMetadataValidator.Validate(root) returns first error or null. On error return Problem status 500, title "Invalid form configuration", detail validator result.
3. Clone fields JSON, read controllingFields through helper, clone componentDefinitions if present or serialize empty Dictionary<string,object> to JsonElement if missing. If componentDefinitions is not object, return 500 with same title and detail "Component definitions must be an object." Cloning preserves values after document disposal.
4. Query DynamicFieldDefinitions.AsNoTracking for tenant, order DisplayOrder, materialize asynchronously with cancellation.
5. Return FormConfigDto(fields, mapped definitions list, controllingFields, components). ActionResult implicitly wraps DTO; no explicit Ok call. No database writes.

### GetDependentFields
Public async Task<ActionResult<PagedResponseDto<DynamicFieldDefinitionDto>>> GetDependentFields([FromQuery] string parentFieldKey, [FromQuery] string selectedValue, [FromQuery] int page = 1, [FromQuery] int limit = DefaultPageSize, CancellationToken cancellationToken = default).
GET /api/config/dependent-fields, /api/form/dependent-fields and /api/v1/conditional-field-rules. Attributes advertise 200/400/409.
1. Validate page/limit. Reject blank parent/value or parent length >100/value length >200 with 400 DEPENDENCY_PARAMETERS_REQUIRED, title "Missing dependency parameters", detail "parentFieldKey and selectedValue are required."
2. Resolve tenant, read trusted JSON, obtain controlling fields. Compute normalizedKey=parentFieldKey.Trim().ToLowerInvariant(). Require trimmed parent in controlling list using OrdinalIgnoreCase; else 400 INVALID_PARENT_FIELD, title "Unsupported controlling field", detail naming original parent.
3. Build LINQ join between no-tracking dependencies and definitions using composite {TenantId, Id}; filter dependency tenant, ParentFieldKey == normalizedKey, TriggerValue == selectedValue, IsActive. selectedValue is not trimmed or case-normalized by this action. SQL collation affects equality. Project Definition, DependencyOrder and RequiredOverride.
4. Count all matches; order by dependency order, definition order, definition label; skip/take and materialize current page.
5. Defensive conflict check groups current page by definition ID, selects explicit nonnull overrides, counts distinct boolean values; if >1, return 409 CONFLICTING_FIELD_RULES, title "Conflicting conditional rules", detail naming definition ID. This is page-local, not a global cross-parent save-time check.
6. Map each definition with dependency order and optional required override via ToDto, return Ok paged response. Null override falls back to base; explicit false is retained.

### ReadFormConfigurationAsync(CancellationToken cancellationToken)
Private async Task<JsonDocument>. Combine ContentRootPath, Config, form-config.json; open stream using await using; return awaited JsonDocument.ParseAsync with cancellation. Stream disposed on completion; caller owns/disposes document. No caching or catch for IO/parse errors.

### ReadControllingFields(JsonElement root)
Private static List<string>. Missing or nonarray controllingFields returns []; else enumerate only string elements, GetString, reject blanks, trim, Distinct OrdinalIgnoreCase, materialize list. Does not lowercase returned keys or validate their correspondence with fields.

### TryValidatePaging(int page, int limit, out ProblemDetails? problem)
Private static bool. Same inclusive 1..1,000,000 page and 1..100 limit bounds as CategoriesController; returns null out value on success, else 400 problem with Type https://example.invalid/problems/invalid-pagination, title "Invalid pagination parameters", range detail and INVALID_PAGINATION code. No explicit Instance assignment.

### CreateProblem(int status, string title, string detail, string code)
Private instance ProblemDetails. Type uses invariant lowercase code with underscores replaced by hyphens, copies title/status/detail, request path Instance and original Extensions["code"]. Returns object, does not itself write HTTP response.

### Existing metadata path
Trusted JSON + tenant definitions → GridMetadataValidator and ToDto → FormConfigDto.
Parent/value query + configured parent check → tenant composite join → count/page → conflict check → ToDto overrides → paged response.


## 4. Refactoring changes
One blank line inserted between the grid metadata guard and fields JSON extraction in Get. No statement, guard order, route, query, serialization or error changed.

## 5. Edge cases and gotchas
Missing config file and invalid JSON may propagate to global error handling. Get explicitly validates grid metadata, while GetDependentFields reads controlling fields without that full grid validation. A nonobject root may fail property access in helper. Page-local conflict check cannot detect cross-parent conflict by itself. Save-time applicability uses a different traversal and OrdinalIgnoreCase comparisons. Do not silently normalize SQL query behavior to match in-memory behavior. Metadata definitions are read independently from rule query.

## 6. Deferred improvements (not implemented)
Caching JSON, extracting shared paging or problem factories, broadening controlling fields, changing conditional-rule query/collation or adding stable tie-breakers are separate behavior decisions.

## 7. Verification
Static source comparison against baseline. Runtime build, HTTP and database regression tests were not executed here. See [module checklist](README.md).
