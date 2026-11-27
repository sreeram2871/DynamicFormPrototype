# ComponentValueDto.cs

Source: [Dtos/ComponentValueDto.cs](../../../../api/DynamicForm.Api/Dtos/ComponentValueDto.cs). Baseline: `6359dee41d56e0e00cd8dadb992fe7879183c24a`.

## 1. Overview
Shared request/response transport contract for a standalone reusable component instance and its child field values; grid rows have a separate DTO shape.

## 2. Dependencies and consumers
No explicit imports; implicit SDK imports provide Dictionary<TKey,TValue>. Referenced by [SaveRecordDto](SaveRecordDto.cs.md) and [FormRecordDto](FormRecordDto.cs.md). [Mapping/ComponentPersistence.cs](../../../../api/DynamicForm.Api/Mapping/ComponentPersistence.cs) validates/applies standalone submissions; [Mapping/FormRecordMapping.cs](../../../../api/DynamicForm.Api/Mapping/FormRecordMapping.cs) deserializes stored standalone JSON to DTOs. [Controllers/RecordController.cs](../../../../api/DynamicForm.Api/Controllers/RecordController.cs) orchestrates these helpers. Frontend ComponentValue: [types/formRecord.ts](../../../../web/src/types/formRecord.ts).

## 3. Detailed breakdown (source order)
The file-scoped namespace is DynamicForm.Api.Dtos. The public sealed positional record declares its constructor and compiler-generated init-only properties in the listed order. It has no custom method bodies. Record equality is compiler-generated; collection-valued members are not automatically deep-copied or structurally compared.

| Constructor/property | JSON key | Purpose |
|---|---|---|
| ComponentKey: string | componentKey | Trusted metadata definition key supplied by client and checked by server. |
| InstanceKey: string | instanceKey | Stable standalone instance identifier. |
| Values: Dictionary<string,string?> | values | Child field keys mapped to raw strings or null. |

ComponentPersistence.ValidateAsync checks submitted nonnull instances, keys, length <=100, uniqueness, trusted configured instance and matching definition, values presence and ownership collisions; validates child values against trusted configuration. A null submitted component collection returns immediately in that helper. Apply iterates submitted or empty: all-whitespace/null values remove an existing standalone row if present; otherwise creates or merges persisted values. MergeValues preserves omitted keys for same component definition, replaces explicitly submitted keys, resets dictionary when definition changes. FormRecordMapping returns only rows whose GridKey is null as ComponentValueDto; values are deserialized from ValuesJson. Grid rows use GridRowDto instead.

## 4. Refactoring notes
Documentation only. The source record declarations, constructor parameter order, generated properties, types, nullability, default values, attributes and comments are unchanged. No method extraction or contract changes were justified.

## 5. Edge cases and gotchas
Nonnullable Values does not eliminate defensive runtime null checks. Dictionary values may be null; missing keys and explicit null have different merge behavior. Omitted instance is not a deletion. Instance identity is shared with grid rows at persistence layer; do not conflate ComponentKey with InstanceKey.

## 6. Future improvement suggestions (not implemented)
Typed component payloads, changing empty-instance deletion, enforcing required components for omitted collections or exposing storage row IDs would change behavior.

## 7. Verification
Original source retained. Static repository comparison is the verification method for this documentation-only phase. Runtime build and contract regression tests have not been executed in this environment; see [module review](README.md).
