# DynamicFieldDefinitionDto.cs

Source: [Dtos/DynamicFieldDefinitionDto.cs](../../../../api/DynamicForm.Api/Dtos/DynamicFieldDefinitionDto.cs). Baseline: `6359dee41d56e0e00cd8dadb992fe7879183c24a`.

## 1. Overview
Represents dynamic field metadata returned by full form configuration and conditional-field endpoints. Distinct from submitted or persisted field values.

## 2. Dependencies and consumers
No explicit imports; implicit SDK imports provide List<T>. [Mapping/DynamicFieldDefinitionMapping.cs](../../../../api/DynamicForm.Api/Mapping/DynamicFieldDefinitionMapping.cs) builds it from DynamicFieldDefinition. [Controllers/ConfigController.cs](../../../../api/DynamicForm.Api/Controllers/ConfigController.cs) consumes mapping for full and paginated conditional metadata. [FormConfigDto](FormConfigDto.cs.md) embeds the list; [PagedResponseDto](PagedResponseDto.cs.md) wraps conditional results. Frontend DynamicFieldConfig: [types/formConfig.ts](../../../../web/src/types/formConfig.ts).

## 3. Detailed breakdown (source order)
The source comment names GET /api/config and the dependent-fields endpoint; current aliases also include GET /api/form/config and /api/v1/form-configurations, and conditional routes /api/config/dependent-fields, /api/form/dependent-fields, /api/v1/conditional-field-rules. Gateway codes GET_FORM_CONFIG and GET_CONDITIONAL_FIELDS use the versioned endpoints.

The file-scoped namespace is DynamicForm.Api.Dtos. The public sealed positional record declares its constructor and compiler-generated init-only properties in the listed order. It has no custom method bodies. Record equality is compiler-generated; collection-valued members are not automatically deep-copied or structurally compared.

| Constructor/property | JSON key | Purpose |
|---|---|---|
| Id: int | id | Definition identity. |
| Label: string | label | Logical field key. |
| Title: string | title | Display title. |
| Type: string | type | Configured field type token. |
| Format: string | format | Configured format token. |
| Required: bool | required | Effective mandatory status. |
| Default: string? | default | Optional metadata default, sourced from DefaultValue. |
| Options: List<string>? | options | Deserialized option list, possibly null or empty. |
| DisplayOrder: int | displayOrder | Effective ordering value. |

ToDto starts with options=null; nonblank OptionsJson is deserialized to List<string>; JsonException yields an empty list. JSON null can remain null. Constructor uses requiredOverride ?? definition.Required and displayOrder ?? definition.DisplayOrder, preserving explicit false and zero. Full configuration maps definitions ordered by DisplayOrder without overrides; conditional endpoint supplies rule order and required override after its tenant join and rule checks. No value storage or visibility computation occurs inside this DTO.

## 4. Refactoring notes
Documentation only. The source record declarations, constructor parameter order, generated properties, types, nullability, default values, attributes and comments are unchanged. No method extraction or contract changes were justified.

## 5. Edge cases and gotchas
Label is not Title. Null Options and empty list are distinguishable. Do not correct historical Type/Format tokens or rename Default. Conditional metadata may carry a different Required or DisplayOrder for the same Id than the base metadata. Conflicting rule handling belongs to the controller.

## 6. Future improvement suggestions (not implemented)
Typed field kinds, standardized format values, stricter option parsing, or adding rule details to the payload require separate contract review.

## 7. Verification
Original source retained. Static repository comparison is the verification method for this documentation-only phase. Runtime build and contract regression tests have not been executed in this environment; see [module review](README.md).
