# ComponentApiOptions.cs

Source: [ComponentApiOptions.cs](../../../../api/DynamicForm.Api/Mapping/ComponentApiOptions.cs). Baseline: `f54cfa42762475f8f040d49259c6c5dd87619009`.

## 1. Overview
Validates selected component/grid child option values against trusted metadata and active tenant database choices. Queries SQL directly, not HTTP.

## 2. Dependencies and consumers
System.Globalization, System.Text.Json, System.Text.RegularExpressions, AppDbContext and EF Core. ComponentPersistence.ValidateValuesAsync invokes ValidateAsync for dataSource fields; GridPersistence delegates child validation to the same component method. Supported endpoints correspond to CategoriesController, but no controller or gateway invocation is made by this validator.

## 3. Detailed source breakdown
### ValidateAsync(AppDbContext db, int tenantId, JsonElement field, JsonElement source, IReadOnlyDictionary<string,string?> values, string selectedValue, CancellationToken cancellationToken)
Returns null on success or a validation error string. No storage mutation. Checks in original order:
1. Define unsupported error "Unsupported component option API configuration." and invalid error "Value is not an active configured option for the current tenant and parent." Require field type list, GET method, apiCode or url, responseMapping.items = items, value and label mappings present. If queryParameters is present it must be an empty object.
2. Read dependsOn as ordinal set (or empty). Any missing or whitespace parent yields "Select the required parent option before choosing this value."
3. If apiCode present, map GET_CATEGORIES to /api/v1/categories and GET_DEPENDENT_OPTIONS to /api/v1/categories/{parentCategoryId}/dependent-options; unknown code maps to empty string. Otherwise use legacy url or empty string. Present apiCode takes precedence, even when unsupported.
4. If pathParameters exists it must be an object. For each binding, require token {binding.Name} in path and nonempty string. Dollar-prefixed binding refers to a declared dependency in values; unknown dependency/key is unsupported. Whitespace resolved value gives parent-option error. Replace token using Uri.EscapeDataString and ordinal matching.
5. Read value and label mapping names. For exact categories path, allow value id/name and label name. Query active categories for tenant, AsNoTracking. id uses TryCanonicalId then AnyAsync; name loads names and compares ordinally.
6. Otherwise regex ^/api/v1/categories/([0-9]+)/dependent-options$ must match and parent ID must be canonical; allow value id/value/label and label label/value. Verify active tenant parent exists, then filter active options by tenant and parent. Numeric ID uses TryCanonicalId and AnyAsync; text loads OptionValue or OptionLabel and compares ordinally. All EF async calls receive cancellationToken.
7. Return null if match, invalid otherwise. Unsupported paths/configurations are not arbitrary URL calls.

### TryCanonicalId(string value, out int id)
Private static bool; int.TryParse with NumberStyles.None and InvariantCulture, id > 0, and invariant ToString equals original value. Rejects signs, spaces, leading zeros, overflow, zero and negative values. Stronger format rules than general tenant parsing. No normalization of submitted text.

## 4. Refactoring changes
Whitespace only: move switch-expression opening brace to its own line. No cases, string literals, query conditions or operators changed.

## 5. Edge cases and gotchas
Malformed trusted JSON can throw where GetProperty/GetString/EnumerateArray assume shape. Case-sensitive mapping names and text equality are intentional. Unknown code does not fall back to legacy URL. Missing dependencies differ from unsupported bindings. No arbitrary remote endpoint support or pagination request is made.

## 6. Deferred improvements (not implemented)
Adding supported routes, flexible casing, caching, query parameter support or generalized HTTP validation requires separate behavior review.

## 7. Verification
Static comparison against baseline; runtime build, database and HTTP checks not executed here. See [module checklist](README.md).
