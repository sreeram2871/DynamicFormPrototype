# FormConfigDto.cs

Source: [Dtos/FormConfigDto.cs](../../../../api/DynamicForm.Api/Dtos/FormConfigDto.cs). Baseline: `6359dee41d56e0e00cd8dadb992fe7879183c24a`.

## 1. Overview
Top-level form configuration response combining JSON-file metadata and tenant-specific dynamic definitions.

## 2. Dependencies and consumers
Explicit using System.Text.Json provides JsonElement; implicit imports provide List<T>. [Controllers/ConfigController.cs](../../../../api/DynamicForm.Api/Controllers/ConfigController.cs) reads Config/form-config.json and constructs the DTO; [Mapping/DynamicFieldDefinitionMapping.cs](../../../../api/DynamicForm.Api/Mapping/DynamicFieldDefinitionMapping.cs) maps database definitions; [DynamicFieldDefinitionDto](DynamicFieldDefinitionDto.cs.md) is nested. Frontend RawFormConfig in [types/formConfig.ts](../../../../web/src/types/formConfig.ts) is returned by getConfig() in [api/formApi.ts](../../../../web/src/api/formApi.ts).

## 3. Detailed breakdown (source order)
The file-scoped namespace is DynamicForm.Api.Dtos. The public sealed positional record declares its constructor and compiler-generated init-only properties in the listed order. It has no custom method bodies. Record equality is compiler-generated; collection-valued members are not automatically deep-copied or structurally compared.

| Constructor/property | JSON key | Purpose |
|---|---|---|
| Fields: JsonElement | fields | Raw configured form items, not a typed C# field list. |
| DynamicFields: List<DynamicFieldDefinitionDto> | dynamicFields | Tenant definitions mapped to DTOs. |
| ControllingFields: List<string> | controllingFields | Configured controlling field keys. |
| ComponentDefinitions: JsonElement | componentDefinitions | Raw reusable component definitions object. |

ConfigController.Get reads and disposes a JsonDocument, validates grid metadata, clones fields and any componentDefinitions before returning, or creates an empty JSON object when component definitions are absent. It rejects a non-object componentDefinitions with HTTP 500. ReadControllingFields returns [] for absent/non-array metadata; otherwise keeps strings, drops blanks, trims and deduplicates case-insensitively. The controller queries tenant definitions ordered by DisplayOrder, maps them and constructs FormConfigDto. GET /api/v1/form-configurations (also /api/config and /api/form/config) returns this response; gateway GET_FORM_CONFIG forwards it.

```mermaid
flowchart LR
 A[form-config.json] --> B[ConfigController]
 D[SQL tenant definitions] --> B
 B --> C[FormConfigDto]
 C --> E[Gateway / React metadata processing]
```

## 4. Refactoring notes
Documentation only. The source record declarations, constructor parameter order, generated properties, types, nullability, default values, attributes and comments are unchanged. No method extraction or contract changes were justified.

## 5. Edge cases and gotchas
JsonElement is not a string containing JSON; its raw structure is serialized into the response. Clone calls matter because the source document is disposed. Missing componentDefinitions produces an object, not an array or null. ControllingFields is normalized by controller, not DTO. The frontend permits optional componentDefinitions for compatibility although this backend record includes it.

## 6. Future improvement suggestions (not implemented)
Replacing raw JSON with strongly typed metadata models or adding configuration version fields would change parsing and contract behavior.

## 7. Verification
Original source retained. Static repository comparison is the verification method for this documentation-only phase. Runtime build and contract regression tests have not been executed in this environment; see [module review](README.md).
