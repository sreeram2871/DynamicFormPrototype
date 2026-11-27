# FormRecordDto.cs

Source: [Dtos/FormRecordDto.cs](../../../../api/DynamicForm.Api/Dtos/FormRecordDto.cs). Baseline: `6359dee41d56e0e00cd8dadb992fe7879183c24a`.

## 1. Overview
Declares DynamicFieldDto for a dynamic value with metadata and FormRecordDto for the current tenant's complete form response.

## 2. Dependencies and consumers
No explicit imports; implicit List<T>. [Mapping/FormRecordMapping.cs](../../../../api/DynamicForm.Api/Mapping/FormRecordMapping.cs) constructs both records from the persisted record and supplied definitions; [Mapping/GridPersistence.cs](../../../../api/DynamicForm.Api/Mapping/GridPersistence.cs) constructs grids. [Controllers/RecordController.cs](../../../../api/DynamicForm.Api/Controllers/RecordController.cs) returns FormRecordDto on GET and successful save. Nested [ComponentValueDto](ComponentValueDto.cs.md) and [GridValueDto](GridValueDto.cs.md). Frontend FormRecord and DynamicFieldValue in [types/formRecord.ts](../../../../web/src/types/formRecord.ts); getRecord/saveRecord in [api/formApi.ts](../../../../web/src/api/formApi.ts).

## 3. Detailed breakdown (source order)
The file-scoped namespace is DynamicForm.Api.Dtos. The public sealed positional record declares its constructor and compiler-generated init-only properties in the listed order. It has no custom method bodies. Record equality is compiler-generated; collection-valued members are not automatically deep-copied or structurally compared.

### DynamicFieldDto
| Constructor/property | JSON key | Purpose |
|---|---|---|
| Label: string | label | Definition logical key. |
| Type: string | type | Definition type. |
| Value: string? | value | Stored raw value or null when absent/cleared. |
| Format: string | format | Definition format. |

### FormRecordDto
| Constructor/property | JSON key | Purpose |
|---|---|---|
| Name: string | name | Stored static name. |
| Category: string | category | Readable category text. |
| CategoryId: int? | categoryId | Stable relational selection or null. |
| CategoryDependentOptionId: int? | categoryDependentOptionId | Selected child option or null. |
| StudentStatus: string | studentStatus | Stored student status. |
| Priority: string | priority | Stored priority. |
| DynamicFields: List<DynamicFieldDto> | dynamicFields | One projection per supplied definition, using matching stored value if present. |
| Components: List<ComponentValueDto> | components | Standalone values (GridKey null), decoded from stored JSON. |
| Grids: List<GridValueDto> | grids | Ordered grouped grid data from GridPersistence.ToDtos. |

GET /api/v1/form-records/current (also /api/record and /api/form-record), gateway GET_FORM_RECORD: controller resolves tenant, loads record with both navigation collections and returns 404 if absent; otherwise gets tenant definitions and maps record. PUT through FORM_SAVE returns 201 for newly created record (Location provided by business API) or 200 for existing record. Mapping returns static fields in positional order, then dynamic projections, standalone list and grids. The gateway forwards status/content type/body but not arbitrary upstream headers such as Location. TenantId and database record Id are not properties of this response.

## 4. Refactoring notes
Documentation only. The source record declarations, constructor parameter order, generated properties, types, nullability, default values, attributes and comments are unchanged. No method extraction or contract changes were justified.

## 5. Edge cases and gotchas
DynamicFields contains definitions supplied by controller, not only currently visible fields; hidden stored values can be restored by client. Missing row and stored null can produce the same value. Components/Grids are backend lists while TypeScript treats them as optional for compatibility. Malformed persisted JSON can fail mapping. DTO omits storage identity; tenant is carried by request context.

## 6. Future improvement suggestions (not implemented)
Adding tenant/record IDs, returning only visible fields or changing value types would change the existing response contract.

## 7. Verification
Original source retained. Static repository comparison is the verification method for this documentation-only phase. Runtime build and contract regression tests have not been executed in this environment; see [module review](README.md).
