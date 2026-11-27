# DynamicFieldDefinition.cs

Source: [DynamicFieldDefinition.cs](../../../../api/DynamicForm.Api/Models/DynamicFieldDefinition.cs). Baseline: `3d99ac6b9fbb07f7886b7f15dde33c8d44caebdc`.

## 1. Overview
Tenant-owned metadata describing a dynamic field, independently of its submitted value. Determines field identity, title, type, formatting, required default, ordering and option JSON. It does not render or validate itself.

## 2. Dependencies and consumers
No explicit imports. [AppDbContext](../../../../api/DynamicForm.Api/Data/AppDbContext.cs) exposes DynamicFieldDefinitions and keys. [ConfigController](../../../../api/DynamicForm.Api/Controllers/ConfigController.cs) reads tenant definitions and joins conditional rules. [DynamicFieldDefinitionMapping](../../../../api/DynamicForm.Api/Mapping/DynamicFieldDefinitionMapping.cs) converts to DTO with optional required/order overrides. [RecordController](../../../../api/DynamicForm.Api/Controllers/RecordController.cs) loads definitions, resolves applicable definitions and validates submitted values. [FormRecordMapping](../../../../api/DynamicForm.Api/Mapping/FormRecordMapping.cs) matches submitted labels and maps stored values. [DynamicFieldDependency](DynamicFieldDependency.cs.md) and [DynamicFieldValue](DynamicFieldValue.cs.md) reference its identity.

## 3. Detailed breakdown (source order)
Existing comment identifies tenant ownership and configured select/radio options. Public sealed class with ordinary auto-properties.
| Property | CLR initial value | What, why and how |
|---|---|---|
| Id: int | 0 | Convention primary key; referenced by rules and saved values. |
| TenantId: int | 0 | Owner; used in definition queries and rule joins. |
| Label: string | string.Empty | Logical field key, used by submissions and conditional parent resolution, not necessarily human-facing text. |
| Title: string | string.Empty | Human-facing field title returned in metadata. |
| Type: string | string.Empty | Configured type token; consumers interpret it. No enum or normalization here. |
| Format: string | string.Empty | Configured format metadata forwarded to DTO; interpretation belongs to consumers. |
| Required: bool | false | Default required flag; effective required status may be overridden by matching rule. |
| DefaultValue: string? | null | Optional configured initial value; distinct from a persisted DynamicFieldValue. |
| DisplayOrder: int | 0 | Definition ordering in metadata and record queries. |
| OptionsJson: string? | null | Serialized configured options, interpreted by mapper; no JSON parsing in entity. |

### Relational rules
Unique index (TenantId, Label) and alternate key (TenantId, Id), named AK_DynamicFieldDefinitions_TenantId_Id. DynamicFieldDependency has composite FK to alternate key and Restrict delete. DynamicFieldValue references definition Id alone, with Restrict delete. No new length constraints or JSON check for OptionsJson are declared by this entity's AppDbContext configuration.

### DTO mapping and effective metadata
ToDto initializes options to null; when OptionsJson is nonblank, it deserializes List<string>; JsonException becomes an empty list. JSON null can remain null. Returns fields in existing DTO order; requiredOverride ?? definition.Required and displayOrder ?? definition.DisplayOrder preserve explicit false/zero overrides. ConfigController selects matching active rules and supplies these overrides. RecordController constructs new in-memory effective definitions for applicable IDs with required overrides, without rewriting the stored definition. FormRecordMapping matches submitted Label with ordinal equality.

## 4. Refactoring notes
No source change. The existing sealed class, namespace, properties, types, accessors, defaults, attributes, comments and formatting are retained byte-for-byte. There is no method logic to simplify safely; externalizing the explanation into this document avoids unnecessary entity changes.

## 5. Edge cases and gotchas
Label is a stable field key; Title is display text. Type/Format tokens may include historical spellings or casing and should not be silently corrected. Null, blank, invalid JSON and empty array options are not equivalent in all consumer paths. Required=false differs from a null rule override. Same label in different tenants is permitted. DefaultValue is not automatically written by the model.

## 6. Future improvement suggestions (not implemented)
Typed field kinds, standardized format tokens, JSON validation at configuration time, or renaming Label to Key would change contracts or behavior.

## 7. Verification
Original source blob retained. No EF model, migration, schema, DTO, controller or package change. Runtime build and database regression checks are pending; see [module review](README.md).
