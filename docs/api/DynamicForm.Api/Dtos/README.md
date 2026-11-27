# Phase 3 — Backend DTOs review

Baseline master: `6359dee41d56e0e00cd8dadb992fe7879183c24a`. Branch: `refactor/phase-3-backend-dtos`.

## Scope and decision
All nine DTO source files (12 record declarations, counting the generic envelope as one declaration) reviewed against controllers, mapping helpers, API startup configuration and frontend contracts. They already use concise sealed positional records without custom executable methods. No source changes were justified: public constructors, generated properties, attributes, nullability, defaults, serialization names and comments remain unchanged.

| Source | Documentation |
|---|---|
| CategoryDto.cs | [CategoryDto.cs.md](CategoryDto.cs.md) |
| DependentOptionDto.cs | [DependentOptionDto.cs.md](DependentOptionDto.cs.md) |
| DynamicFieldDefinitionDto.cs | [DynamicFieldDefinitionDto.cs.md](DynamicFieldDefinitionDto.cs.md) |
| FormConfigDto.cs | [FormConfigDto.cs.md](FormConfigDto.cs.md) |
| PagedResponseDto.cs | [PagedResponseDto.cs.md](PagedResponseDto.cs.md) |
| ComponentValueDto.cs | [ComponentValueDto.cs.md](ComponentValueDto.cs.md) |
| GridValueDto.cs | [GridValueDto.cs.md](GridValueDto.cs.md) |
| FormRecordDto.cs | [FormRecordDto.cs.md](FormRecordDto.cs.md) |
| SaveRecordDto.cs | [SaveRecordDto.cs.md](SaveRecordDto.cs.md) |

## Existing contract flow
```mermaid
flowchart LR
 UI[React payload / request] --> G[API Gateway]
 G --> C[Business controller]
 C --> D[DTO binding or projection]
 D --> M[Existing mapping and persistence]
 M --> DB[SQL Server]
 M --> R[Response DTO]
 R --> G
 G --> UI
```
GET endpoints primarily construct response DTOs from metadata or database projections. PUT binds SaveRecordDto, validates it and returns FormRecordDto. Gateway forwards HTTP rather than instantiating these business DTOs. Existing JSON web naming is camelCase; raw JsonElement content is retained. No API contract revision proposed.

## Regression and verification
Static scope is documentation-only; compare all DTO blobs with baseline and confirm no changes outside docs. No application build or runtime tests executed in this environment. From repository root:
```powershell
git diff --exit-code 6359dee41d56e0e00cd8dadb992fe7879183c24a HEAD -- api web database
dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj
```
Diff should exit 0 with no output. Use equivalent isolated databases/configuration if exercising runtime endpoints; startup runs migrations.

| ID | Scenario | Expected existing behavior |
|---|---|---|
| DTO-01 | Backend build | No source compilation change |
| DTO-02 | GET_FORM_CONFIG | Same fields, dynamicFields, controllingFields, componentDefinitions |
| DTO-03 | GET_CATEGORIES | Same page envelope and id/name items |
| DTO-04 | GET_DEPENDENT_OPTIONS | Same id/parentCategoryId/value/label/displayOrder |
| DTO-05 | GET_CONDITIONAL_FIELDS | Same options/nulls, required overrides and order |
| DTO-06 | GET_FORM_RECORD | Same static and dynamic fields, components and grids; existing 404 if absent |
| DTO-07 | FORM_SAVE valid | Same 200/201 response and persistence for equivalent input |
| DTO-08 | Missing required request fields | Existing 400 model-state response |
| DTO-09 | Invalid category/child or mandatory values | Existing 422 validation response |
| DTO-10 | Conflicting rules | Existing 409 response |
| DTO-11 | Null/omitted/empty collections | Existing validation and persistence distinctions |
| DTO-12 | Static versus dynamic mode | Existing mode-specific dynamic field updates; component/grid checks in both |

No tests are claimed executed. No migration or seed changes are required by this phase. Future improvement proposals in individual documents are not applied.

## Review checkpoint
Functionality unchanged. Architecture unchanged. Source unchanged; runtime verification pending. Stop after Phase 3 and await approval before merge or Phase 4.
