# Phase 8 — Backend controllers review

Baseline: `ea7dfdf1360ba775c8b63854729f23277d4283ea`. Branch: `refactor/phase-8-backend-controllers`.

## Scope and decision
Reviewed all three business API controllers, public actions and private helpers. Three formatting-only edits across ConfigController.cs and RecordController.cs. CategoriesController.cs retained byte-for-byte. No gateway, frontend, middleware, DTO, mapping, EF model, database migration, config or dependency changes.

| Source file | Documentation |
|---|---|
| CategoriesController.cs | [Guide](CategoriesController.cs.md) |
| ConfigController.cs | [Guide](ConfigController.cs.md) |
| RecordController.cs | [Guide](RecordController.cs.md) |

## Existing routes
| Method | Business API path | Gateway code for versioned path |
|---|---|---|
| GET | /api/v1/categories | GET_CATEGORIES |
| GET | /api/v1/categories/{parentCategoryId:int}/dependent-options | GET_DEPENDENT_OPTIONS |
| GET | /api/config; /api/form/config; /api/v1/form-configurations | GET_FORM_CONFIG |
| GET | /api/config/dependent-fields; /api/form/dependent-fields; /api/v1/conditional-field-rules | GET_CONDITIONAL_FIELDS |
| GET | /api/record; /api/form-record; /api/v1/form-records/current | GET_FORM_RECORD |
| PUT | /api/record; /api/v1/form-records/current | FORM_SAVE |
| POST | /api/form-record/save | Legacy direct alias |

## Verification
From repository root:
```powershell
git diff ea7dfdf1360ba775c8b63854729f23277d4283ea HEAD -- api/DynamicForm.Api/Controllers
dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj
```
Expected source diff: only blank line, initializer formatting and foreach wrapping. No new migration or seed scripts required. Use isolated database/configuration for runtime tests; application startup runs migrations. Compare equivalent baseline and branch inputs and persisted state. No runtime tests executed here.

| ID | Scenario | Expected existing behavior |
|---|---|---|
| CT-01 | Build | Successful compilation |
| CT-02 | Category page, active tenant records | Same envelope, filters, sort |
| CT-03 | Category invalid pagination | 400 INVALID_PAGINATION |
| CT-04 | Dependent options valid/invalid/missing parent | Same 200/400/404 and order |
| CT-05 | Full config across aliases | Same JSON and tenant definitions |
| CT-06 | Invalid trusted grid metadata | Existing 500 configuration problem |
| CT-07 | Conditional rules valid and empty pages | Same filter, overrides and page envelope |
| CT-08 | Missing/invalid controlling key or bounds | Existing 400 responses |
| CT-09 | Conditional override conflict fixture | Existing 409 where applicable |
| CT-10 | GET current record / missing record | 200 or 404; same DTO |
| CT-11 | New vs existing valid save | 201 or 200; same persistence |
| CT-12 | Static save | Dynamic values retained |
| CT-13 | Invalid student/category/child selection | Same 422 codes |
| CT-14 | Nested dynamic rules and conflicting overrides | Same applicability and 409 |
| CT-15 | Hidden/nonapplicable submitted field | Same 422 FIELD_NOT_APPLICABLE |
| CT-16 | Invalid configured option | Same 422 INVALID_FIELD_OPTION |
| CT-17 | Required field/checkbox | Same exact validation messages |
| CT-18 | Standalone/grid validation | Same 422 errors and merge precedence |
| CT-19 | Grid add/edit/reorder/delete, omitted required grid | Same persisted state and validation |
| CT-20 | Gateway routing, tenant isolation, cancellation | Same request path and existing behavior |

Fixtures for new records, conflicts, malformed metadata and standalone/API-backed components should be controlled verification data, not changes to production config. No new SQL writes, runtime build or HTTP checks performed during this phase. Static verification follows commit. Await review before merge or Phase 9.
