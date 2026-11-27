# Phase 7 — Mapping and persistence review

Baseline: `f54cfa42762475f8f040d49259c6c5dd87619009`. Branch: `refactor/phase-7-mapping-persistence`.

## Scope
All seven mapping source files reviewed with controller consumers and current form-config.json. Formatting-only cleanup in ComponentApiOptions.cs, ComponentPersistence.cs and GridPersistence.cs; remaining four source files retained byte-for-byte. No DTO, model, controller, configuration, gateway, migration or dependency changes.

| File | Documentation |
|---|---|
| CategoryMapping.cs | [Guide](CategoryMapping.cs.md) |
| DynamicFieldDefinitionMapping.cs | [Guide](DynamicFieldDefinitionMapping.cs.md) |
| FormRecordMapping.cs | [Guide](FormRecordMapping.cs.md) |
| ComponentApiOptions.cs | [Guide](ComponentApiOptions.cs.md) |
| ComponentPersistence.cs | [Guide](ComponentPersistence.cs.md) |
| GridMetadataValidator.cs | [Guide](GridMetadataValidator.cs.md) |
| GridPersistence.cs | [Guide](GridPersistence.cs.md) |

## Existing orchestration
ConfigController validates trusted grid metadata before mapping definitions. RecordController loads current tenant record and its dynamic/component navigations, validates dynamic rules when not static, validates trusted grid metadata, validates components then grids, merges errors (grid assignment overwrites same key), returns 422 if any, otherwise ApplyTo → ComponentPersistence.Apply → GridPersistence.Apply → SaveChangesAsync → ToDto. Category list action directly projects CategoryDto. Component option validator queries trusted supported tenant options directly rather than gateway/HTTP.

## Verification
From repository root:
```powershell
git diff f54cfa42762475f8f040d49259c6c5dd87619009 HEAD -- api/DynamicForm.Api/Mapping
dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj
```
Expect only documented whitespace differences. Use isolated verification database and same seed/configuration for baseline/branch; API startup calls migrations. No new migration or seed required by Phase 7.

| ID | Regression scenario | Expected existing behavior |
|---|---|---|
| MP-01 | Backend build | Compiles |
| MP-02 | Full/conditional config | Same metadata, options null/empty behavior, true/false required override and order |
| MP-03 | GET record | Same DTO and separate standalone/grid values |
| MP-04 | Static save | Static fields updated; dynamic values retained |
| MP-05 | Dynamic save/clear/hide | Raw values retained, applicable updates only |
| MP-06 | Invalid component ID/key/unknown field | Same 422 errors and keys |
| MP-07 | Required child, 4000-character limit, static options | Same validation |
| MP-08 | API category/dependent choices | Active tenant and parent matching, canonical ID, exact text |
| MP-09 | Optional empty standalone vs omitted | Same delete/preserve behavior |
| MP-10 | JSON merge | Explicit values overwrite, hidden keys retained, definition change resets |
| MP-11 | Required grid empty/omitted | Same required/effective persisted row validation |
| MP-12 | Grid duplicate/reserved/cross-owner IDs and >100 rows | Same error responses |
| MP-13 | Grid add/edit/remove/reorder | Same identities, order, JSON, omitted grids preserved |
| MP-14 | Malformed grid metadata | Same 500 config error |
| MP-15 | Tenant isolation and failed-save persistence | Same behavior with equivalent fixtures |

Standalone and API-backed component tests may require a controlled config fixture because current checked-in metadata uses the addresses grid with static child options. Do not modify checked-in config as part of this phase. No runtime build, database or HTTP tests performed here. Static verification follows commit. Stop before Phase 8; no merge without approval.
