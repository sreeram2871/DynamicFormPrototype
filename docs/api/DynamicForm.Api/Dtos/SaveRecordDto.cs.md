# SaveRecordDto.cs

Source: [Dtos/SaveRecordDto.cs](../../../../api/DynamicForm.Api/Dtos/SaveRecordDto.cs). Baseline: `6359dee41d56e0e00cd8dadb992fe7879183c24a`.

## 1. Overview
Declares the inbound SaveDynamicFieldDto and SaveRecordDto contracts for current tenant record submission; distinct from read DTOs.

## 2. Dependencies and consumers
Explicit using System.ComponentModel.DataAnnotations provides Required. Implicit imports provide List<T>. [Controllers/RecordController.cs](../../../../api/DynamicForm.Api/Controllers/RecordController.cs) binds SaveRecordDto in Put and uses its properties for validation and persistence; [Mapping/FormRecordMapping.cs](../../../../api/DynamicForm.Api/Mapping/FormRecordMapping.cs) ApplyTo writes static/applicable dynamic fields; [Mapping/ComponentPersistence.cs](../../../../api/DynamicForm.Api/Mapping/ComponentPersistence.cs) and [Mapping/GridPersistence.cs](../../../../api/DynamicForm.Api/Mapping/GridPersistence.cs) consume nested collections. [Program.cs](../../../../api/DynamicForm.Api/Program.cs) configures invalid model state response. Nested [ComponentValueDto](ComponentValueDto.cs.md) and [GridValueDto](GridValueDto.cs.md). Frontend SaveDynamicField and SaveRecordPayload: [types/formRecord.ts](../../../../web/src/types/formRecord.ts); saveRecord in [api/formApi.ts](../../../../web/src/api/formApi.ts).

## 3. Detailed breakdown (source order)
The file-scoped namespace is DynamicForm.Api.Dtos. The public sealed positional record declares its constructor and compiler-generated init-only properties in the listed order. It has no custom method bodies. Record equality is compiler-generated; collection-valued members are not automatically deep-copied or structurally compared.

### SaveDynamicFieldDto
| Constructor/property | JSON key | Purpose |
|---|---|---|
| Label: string | label | Logical configured field key. |
| Value: string? | value | Raw submitted value or null. |

### SaveRecordDto (constructor order is significant)
| Constructor/property | JSON key | Declared default / purpose |
|---|---|---|
| [Required] Name: string | name | No explicit default; required static input. |
| [Required] Category: string | category | No explicit default; readable category even when ID provided. |
| [Required] Priority: string | priority | No explicit default; static controlling value. |
| DynamicFields: List<SaveDynamicFieldDto>? | dynamicFields | Nullable; no explicit C# optional argument default. |
| CategoryId: int? | categoryId | = null; optional stable selection. |
| CategoryDependentOptionId: int? | categoryDependentOptionId | = null; optional child selection. |
| StudentStatus: string | studentStatus | = "Yes"; existing default; controller accepts only Yes or No. |
| Components: List<ComponentValueDto>? | components | = null; optional standalone submissions. |
| Grids: List<GridValueDto>? | grids | = null; optional ordered grid submissions. |

Required attributes on primary constructor parameters are existing record validation metadata. ASP.NET Core model binding and validation occurs before action; Program.cs invalid model state factory yields HTTP 400 with REQUEST_VALIDATION_FAILED and ValidationProblemDetails. The DTO constructor itself does not enforce business rules. Preserve optional parameter defaults and nullable annotations; C# argument optionality is not identical to every JSON binding scenario.

### Actual save path
PUT /api/v1/form-records/current (also PUT /api/record and POST /api/form-record/save) consumes JSON. Gateway FORM_SAVE uses PUT and forwards the static query flag; frontend sends JSON.stringify(payload) with Content-Type application/json. Controller's static parameter defaults true, and is separate from DTO.
1. Validate StudentStatus, resolve active tenant category by ID if present or name otherwise, verify child ownership if provided. Invalid selections yield 422. Copy record using dto with { Category = category.Name, CategoryId = category.Id }; positional record supports this non-destructive copy.
2. Load current record and definitions. Static mode skips dynamic field applicability/validation and updates; dynamic mode computes applicable definitions and rejects conflicts (409), non-applicable fields, invalid options or missing required values (422).
3. Both modes validate grid metadata and component/grid values; invalid config yields 500, validation yields 422. Grid helper validates omitted required grids using existing rows; standalone component helper returns early when its collection is null.
4. Apply static/dynamic values, components and grids, SaveChangesAsync, log and map to FormRecordDto. New record returns 201, existing returns 200.

```mermaid
flowchart TD
 A[JSON SaveRecordDto] --> B[Model binding and validation]
 B --> C[RecordController validation]
 C --> D[FormRecordMapping and persistence helpers]
 D --> E[SaveChangesAsync]
 E --> F[FormRecordDto response]
```

## 4. Refactoring notes
Documentation only. The source record declarations, constructor parameter order, generated properties, types, nullability, default values, attributes and comments are unchanged. No method extraction or contract changes were justified.

## 5. Edge cases and gotchas
Priority precedes DynamicFields in constructor unlike response DTO order. DynamicFields is nullable but not an optional C# argument. Static mode still validates component/grid metadata. Omitted, null and empty lists can have different persistence effects: dynamic omitted entries remain stored; omitted whole grid is not applied, explicitly empty optional grid can clear it; null component collection bypasses standalone validation but explicit empty list can trigger missing required instances. TenantId is not a body property. Never infer authorization from submitted CategoryId.

## 6. Future improvement suggestions (not implemented)
Reordering parameters, changing required annotations/defaults, unifying request/response contracts or converting submissions into patch semantics would alter binding, validation or persistence.

## 7. Verification
Original source retained. Static repository comparison is the verification method for this documentation-only phase. Runtime build and contract regression tests have not been executed in this environment; see [module review](README.md).
