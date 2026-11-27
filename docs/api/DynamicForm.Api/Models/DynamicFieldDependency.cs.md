# DynamicFieldDependency.cs

Source: [DynamicFieldDependency.cs](../../../../api/DynamicForm.Api/Models/DynamicFieldDependency.cs). Baseline: `3d99ac6b9fbb07f7886b7f15dde33c8d44caebdc`.

## 1. Overview
Represents one conditional rule linking a controlling field key and selected trigger value to a dynamic field definition within the same tenant. Supports visibility and conditional required overrides.

## 2. Dependencies and consumers
No explicit imports. [AppDbContext](../../../../api/DynamicForm.Api/Data/AppDbContext.cs) maps DynamicFieldDependencies and composite relationship to [DynamicFieldDefinition](DynamicFieldDefinition.cs.md). [ConfigController.GetDependentFields](../../../../api/DynamicForm.Api/Controllers/ConfigController.cs) joins rules to definitions and returns effective metadata. [RecordController.GetApplicableDefinitions](../../../../api/DynamicForm.Api/Controllers/RecordController.cs) evaluates active rules for saves, including nested eligible controlling fields. DynamicFieldDefinitionMapping consumes rule order and required override through its DTO parameters.

## 3. Detailed breakdown (source order)
Existing comment documents visibility matching and the tri-state RequiredOverride. Public sealed class with ordinary auto-properties.
| Property | CLR initial value | What, why and how |
|---|---|---|
| Id: int | 0 | Convention primary key of the rule. |
| TenantId: int | 0 | Owner; part of composite FK and lookup/unique indexes. |
| ParentFieldKey: string | string.Empty | Logical controlling field key, e.g. priority; not a foreign key to another field definition. |
| TriggerValue: string | string.Empty | Selected value that activates rule. |
| DynamicFieldDefinitionId: int | 0 | Target definition Id within tenant. |
| DisplayOrder: int | 1 | Rule-specific order passed to conditional DTO mapping. |
| IsActive: bool | true | Disabled rules are ignored by existing queries. |
| RequiredOverride: bool? | null | null retains definition Required; true makes required; false makes optional. |

### Relational rules
ParentFieldKey required/max 100; TriggerValue required/max 200; DisplayOrder DB default 1; IsActive DB default true. Unique index (TenantId, ParentFieldKey, TriggerValue, DynamicFieldDefinitionId) prevents duplicate same-rule identity; lookup index (TenantId, ParentFieldKey, TriggerValue, IsActive). Composite FK (TenantId, DynamicFieldDefinitionId) to definition(TenantId, Id), Restrict delete.

### Actual consumers and flow
ConfigController joins by tenant and definition ID; filters tenant, normalized parent key, selected value and IsActive; orders by rule DisplayOrder, definition DisplayOrder, definition Label; pages, checks conflicting nonnull overrides within matches and maps to DTO.
RecordController builds selected values from category/priority/studentStatus and nonblank dynamic submissions; starts only with eligible static parents, processes each eligible selected parent once (case-insensitive), adds matched definitions as eligible parents, detects conflicting explicit required overrides across matched rules, then builds effective definition copies. Hidden/unmatched fields are not included in applicable definitions. The entity itself has no traversal or comparison implementation.
```mermaid
flowchart TD
 A[Controlling field value] --> B[Active tenant rules]
 B --> C[Target definition]
 C --> D{RequiredOverride null?}
 D -- Yes --> E[Use definition Required]
 D -- No --> F[Use explicit true or false]
```

## 4. Refactoring notes
No source change. The existing sealed class, namespace, properties, types, accessors, defaults, attributes, comments and formatting are retained byte-for-byte. There is no method logic to simplify safely; externalizing the explanation into this document avoids unnecessary entity changes.

## 5. Edge cases and gotchas
False is an explicit override, not equivalent to null. Multiple different rules may target one field; conflicting true/false overrides are handled by consumers, not by this class. SQL query comparison follows database collation, whereas save traversal uses ordinal ignore-case. ParentFieldKey is free text rather than FK; orphan logical keys are possible. Processed-parent tracking prevents repeated traversal in the save logic; do not move that logic here.

## 6. Future improvement suggestions (not implemented)
A graph/rule engine, explicit parent relationships, normalized matching or rule-priority policy would change architecture or observable rule behavior.

## 7. Verification
Original source blob retained. No EF model, migration, schema, DTO, controller or package change. Runtime build and database regression checks are pending; see [module review](README.md).
