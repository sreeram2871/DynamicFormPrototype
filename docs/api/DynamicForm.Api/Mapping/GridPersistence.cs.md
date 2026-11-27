# GridPersistence.cs

Source: [GridPersistence.cs](../../../../api/DynamicForm.Api/Mapping/GridPersistence.cs). Baseline: `f54cfa42762475f8f040d49259c6c5dd87619009`.

## 1. Overview
Validates grid submissions and effective omitted required grids, applies complete explicitly submitted row collections to shared component storage, and maps stored grid rows into ordered response DTOs.

## 2. Dependencies and consumers
System.Text.Json, System.Text.RegularExpressions; Data, Dtos and Models. RecordController invokes ValidateAsync and Apply; FormRecordMapping invokes ToDtos. ComponentPersistence validates children and merges JSON. AppDbContext tracks FormComponentValues. Current metadata: required addresses grid, component address; schema uses nullable GridKey and DisplayOrder.

## 3. Detailed source breakdown
### ValidateAsync(JsonElement root, List<GridValueDto>? submitted, FormRecord record, AppDbContext db, int tenantId, CancellationToken cancellationToken)
Creates ordinal errors dictionary, materializes fields, configured grids keyed ordinally, reserves all top-level field keys ignoring case. seenGrids and seenRows ignore case; seenRows shared across grids. Loops submitted ?? []; rejects null grid, blank/over-100 grid key, duplicate, unknown exact grid key or null Rows with errors["grids"] = ["Unknown, duplicate or invalid grid."]. Valid grid delegates to ValidateRowsAsync.
Then loops configured grids. Skip optional or seen required grids. For omitted required grid, call ToDtos(record) and find exact key; if exists, create temporary record copies via with and filter child dictionaries to current definition keys (ordinal), not persisted rows. Validate effective existing grid or new GridValueDto(key, []). Return errors.

### ValidateRowsAsync(JsonElement root, JsonElement definition, GridValueDto grid, FormRecord record, HashSet<string> reserved, HashSet<string> seenRows, Dictionary<string,string[]> errors, AppDbContext db, int tenantId, CancellationToken cancellationToken)
Private static async Task. Empty required grid yields "At least one record is required."; >100 rows yields "A grid may contain at most 100 records." and returns. For each row reject null, blank/over-100 RowId, regex mismatch \A[A-Za-z0-9][A-Za-z0-9_-]*\z, collision with reserved top-level key, duplicate shared row ID, blank/mismatched/over-100 ComponentKey or null Values. Error at grid key "Invalid or duplicate grid row." Continue. Build prefix gridKey+"."+rowId. Find existing record row by ordinal-ignore-case instance ID; if existing ownership grid key, exact instance ID or component key differs, error at prefix "Row identifier is already owned by another component or grid." Continue. Delegate child validation with required=true, same error dictionary and cancellation token.

### Apply(FormRecord record, List<GridValueDto>? submitted, AppDbContext db)
Internal static void. Iterate only submitted grids (null → empty). Build dictionary of existing exact GridKey rows keyed InstanceKey ordinal; incoming row ID hash set ordinal. Remove existing rows absent from incoming, both navigation and DbSet. Iterate submitted row order by index; find existing row or create FormComponentValue with TenantId, FormRecordId, InstanceKey, ComponentKey, GridKey and add to navigation. Set DisplayOrder=index+1. Call ComponentPersistence.MergeValues. No SaveChanges; caller commits.
Explicit empty optional grid deletes its existing rows if validated. Omitted grids not applied.

### ToDtos(FormRecord record)
Internal static List<GridValueDto>. Select nonnull GridKey rows, group by GridKey ordinal, order groups ordinally. For each group, sort DisplayOrder then InstanceKey ordinal, project GridRowDto with InstanceKey as RowId, ComponentKey, decoded Dictionary<string,string?> or empty if JSON null; materialize each group and outer list. Standalone rows excluded. Hidden/stored child keys retained in returned dictionaries.

### Validation-to-save flow
```mermaid
flowchart TD
 A[Trusted metadata and submitted grids] --> B[ValidateAsync]
 B --> C[ValidateRowsAsync]
 C --> D[Shared child validation]
 D --> E{Errors?}
 E -- Yes --> F[Controller returns 422]
 E -- No --> G[Apply]
 G --> H[MergeValues and row order]
 H --> I[Controller SaveChangesAsync]
 I --> J[ToDtos response]
```

## 4. Refactoring changes
Whitespace only: split the five existing entity initializer assignments onto separate lines, and split OrderBy/ThenBy across lines. No sequence, expressions, ownership rules or ordering changes.

## 5. Edge cases and gotchas
Rows are complete collection replacement for submitted grids, not patch operations. Required omitted grids validate effective existing rows with temporary filtered child values. Null/omitted grid list still runs required-grid checks. Shared row-ID uniqueness spans grids; reserved form keys cannot be row IDs. Case-insensitive validation versus ordinal persistence is intentional. Malformed JSON can fail projection. Validation and apply rely on same loaded aggregate; no new concurrency protection.

## 6. Deferred improvements (not implemented)
Changing validation to parallel execution, reordering guard expressions, indexing the aggregate, altering row IDs/ownership, merging grid collections incrementally or deleting hidden keys needs dedicated behavior tests.

## 7. Verification
Static comparison against baseline; runtime build, database and HTTP checks not executed here. See [module checklist](README.md).
