# DynamicFieldDefinitionMapping.cs

Source: [DynamicFieldDefinitionMapping.cs](../../../../api/DynamicForm.Api/Mapping/DynamicFieldDefinitionMapping.cs). Baseline: `f54cfa42762475f8f040d49259c6c5dd87619009`.

## 1. Overview
Maps tenant-owned metadata to DynamicFieldDefinitionDto; supports optional rule-specific order and required overrides.

## 2. Dependencies and consumers
System.Text.Json supplies JsonSerializer and JsonException. Models and Dtos namespaces supply source and target types. ConfigController.Get maps full metadata; GetDependentFields supplies dependency order and required override. The mapper does not evaluate conditional rules itself.

## 3. Detailed source breakdown
### ToDto(this DynamicFieldDefinition definition, int? displayOrder = null, bool? requiredOverride = null)
Public static extension method. Starts with nullable List<string> options = null. If OptionsJson is nonblank, deserialize it into List<string>. Catch only JsonException and set options to an empty list. A JSON null can still yield null. Constructs the DTO in positional order:

| Argument | Value |
|---|---|
| Id | definition.Id |
| Label | definition.Label |
| Title | definition.Title |
| Type | definition.Type |
| Format | definition.Format |
| Required | requiredOverride ?? definition.Required |
| Default | definition.DefaultValue |
| Options | parsed options |
| DisplayOrder | displayOrder ?? definition.DisplayOrder |

Null override falls back, explicit false/zero does not. No entity updates. No trimming, normalization or deduplication of the options. See [metadata DTO](../Dtos/DynamicFieldDefinitionDto.cs.md).

## 4. Refactoring changes
No source change; existing control flow and exception handling are retained.

## 5. Edge cases and gotchas
Missing/blank OptionsJson, JSON null, empty array and malformed JSON may produce distinct outputs. Deserialization does not validate option semantics; save-time validation is separate. Other exception types are not swallowed. A null definition is not supported.

## 6. Deferred improvements (not implemented)
Adding metadata validation or caching parsed options could change errors, memory behavior and contract semantics.

## 7. Verification
Static comparison against baseline; runtime build, database and HTTP checks not executed here. See [module checklist](README.md).
