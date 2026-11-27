# Phase 2 — Backend models review

Baseline master: `3d99ac6b9fbb07f7886b7f15dde33c8d44caebdc`. Branch: `refactor/phase-2-backend-models`.

## Scope
All seven source entities reviewed in source order together with AppDbContext and their controller/mapping consumers. No executable-code refactor was justified: these classes already use simple sealed classes and auto-properties. Preserve every source blob, including BOMs, comments, defaults, annotations and collection initializers. No migration, database, DTO, controller, project or other module changes.

| Entity | Documentation | Source decision |
|---|---|---|
| Category | [Category.cs.md](Category.cs.md) | Unchanged |
| CategoryDependentOption | [CategoryDependentOption.cs.md](CategoryDependentOption.cs.md) | Unchanged |
| DynamicFieldDefinition | [DynamicFieldDefinition.cs.md](DynamicFieldDefinition.cs.md) | Unchanged |
| DynamicFieldDependency | [DynamicFieldDependency.cs.md](DynamicFieldDependency.cs.md) | Unchanged |
| DynamicFieldValue | [DynamicFieldValue.cs.md](DynamicFieldValue.cs.md) | Unchanged |
| FormComponentValue | [FormComponentValue.cs.md](FormComponentValue.cs.md) | Unchanged |
| FormRecord | [FormRecord.cs.md](FormRecord.cs.md) | Unchanged |

## Existing entity relationships (logical view)
```mermaid
erDiagram
 CATEGORY ||--o{ CATEGORY_DEPENDENT_OPTION : contains
 CATEGORY o|--o{ FORM_RECORD : selected
 CATEGORY_DEPENDENT_OPTION o|--o{ FORM_RECORD : selected
 FORM_RECORD ||--o{ DYNAMIC_FIELD_VALUE : stores
 DYNAMIC_FIELD_DEFINITION ||--o{ DYNAMIC_FIELD_VALUE : defines
 DYNAMIC_FIELD_DEFINITION ||--o{ DYNAMIC_FIELD_DEPENDENCY : targeted_by
 FORM_RECORD ||--o{ FORM_COMPONENT_VALUE : owns
```
Category-to-option, category selections, dependency-to-definition and component-to-record relationships include tenant in composite keys; DynamicFieldValue uses single-column FKs to record and definition despite its denormalized TenantId. FormRecord has unique TenantId, so there is at most one saved record per tenant. The diagram omits indexes and delete actions; individual documents detail them.

## Verification and regression plan
Static scope: only documentation intended. Entity blob equality, unchanged AppDbContext/migrations and branch diff to be checked after commit. No build or SQL execution in this environment (.NET SDK and sqlcmd unavailable). No database writes or seed execution. Runtime results pending, not inferred from Phase 1.

From repository root on the Phase 2 branch:
```powershell
dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj
git diff --exit-code 3d99ac6b9fbb07f7886b7f15dde33c8d44caebdc HEAD -- api/DynamicForm.Api
```
Second command should exit 0 and show no differences. Use an isolated verification database if starting the business API (startup migrates). Compare the same inputs and database fixture on baseline and branch. Existing gateway/React paths remain unchanged.

| ID | Scenario | Expected current behavior |
|---|---|---|
| M-01 | Build backend | Successful compile with existing dependencies |
| M-02 | Tenant categories | Active tenant-specific options, stable IDs/names |
| M-03 | Cascading category selection | Active options only for selected tenant/parent |
| M-04 | Mismatched dependent option on save | Existing validation rejection; no incompatible selection persisted |
| M-05 | Conditional field rules | Same visibility and null/true/false required overrides |
| M-06 | Save and reload static fields | Same current tenant record, category ID and display text |
| M-07 | Dynamic field save, clear and hide | Raw values/null preserved; hidden values retained |
| M-08 | Standalone component save/reload | Same instance ownership and JSON values |
| M-09 | Grid add/edit/delete/reorder | Same grid ownership, instance IDs and ordering |
| M-10 | Tenant isolation | Same tenant-specific data returned and persisted |
| M-11 | Database schema | No model or migration diff; no new schema changes required by Phase 2 |

Runtime testing should use controlled data; do not mutate shared/production data. No test is claimed executed here.

## Deferred improvements
Potential typed metadata, stronger tenant relationships for dynamic values, database-generated record IDs and domain validation are documented but deliberately not implemented. They require separate approval and may change current behavior or architecture.

## Review checkpoint
Functionality unchanged. Architecture unchanged. Evidence: source preserved; runtime verification still pending. Stop after Phase 2; do not merge or proceed until approved.
