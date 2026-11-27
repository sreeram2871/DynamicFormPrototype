# GridMetadataValidator.cs

Source: [GridMetadataValidator.cs](../../../../api/DynamicForm.Api/Mapping/GridMetadataValidator.cs). Baseline: `f54cfa42762475f8f040d49259c6c5dd87619009`.

## 1. Overview
Validates trusted form configuration shape before configuration delivery and record saving. Returns first error string, or null. No writes.

## 2. Dependencies and consumers
System.Text.Json and System.Text.RegularExpressions. ConfigController.Get calls Validate before returning metadata; RecordController.Put calls before component/grid validation. Invalid configuration yields HTTP 500 in these consumers. Current config has required addresses grid referencing address definition.

## 3. Detailed source breakdown
### Validate(JsonElement root)
Internal static string?. Root must be object with fields array, else "Form fields must be an array." Materialize items, require every item object, nonblank string key, unique key ignoring case, nonblank type; otherwise "Invalid or duplicate form field key."
For items whose type is exactly grid:
- key max 100, regex \A[A-Za-z][A-Za-z0-9_-]*\z; nonblank label; required must be JSON boolean; nonblank componentKey max 100; componentDefinitions object; exact matching definition object with nonblank type and nonempty fields array. Otherwise "Invalid grid component reference or configuration: "+key.
- Each child object requires identifier regex above, unique key ignoring case, nonblank label, type text/list/options, required boolean. Exact child keys are also recorded in ordinal set. Otherwise "Invalid grid component field: "+key.
- columns must be nonempty array, else "Grid columns must be a nonempty array: "+key.
- Each column object requires nonblank key present in exact child set, unique ordinal column key and nonblank label; else "Invalid or duplicate grid column: "+key.
Return null after all items pass. No schema mutation or normalization. Other form item types are only checked for basic key/type shape here.

### TryString(JsonElement item, string property, out string value)
Private static bool; initializes value to string.Empty, checks property exists and JSON string kind; sets GetString() ?? string.Empty; returns !IsNullOrWhiteSpace(value). No trimming. Call sites ensure object kind before accessing property.

## 4. Refactoring changes
No source change. Guard order and precise error strings retained.

## 5. Edge cases and gotchas
Grid identifiers must start with letter, unlike grid row IDs which may start with digit. Child key duplicates ignore case; column references require exact case. This is not exhaustive validation of every metadata property or dataSource. First failure terminates validation; do not aggregate errors without contract review.

## 6. Deferred improvements (not implemented)
Broader schema validation, cached metadata, normalized identifiers or aggregate configuration errors require separate approval.

## 7. Verification
Static comparison against baseline; runtime build, database and HTTP checks not executed here. See [module checklist](README.md).
