# form-config.json

Source: [form-config.json](../../../../api/DynamicForm.Api/Config/form-config.json). Baseline: `9d608944c0a80536d33c3c444e1ca4f640e0e69b`.

## Overview
Trusted form rendering/validation metadata read separately from ASP.NET Core appsettings. ConfigController reads file from ContentRootPath/Config/form-config.json for config and conditional-field requests. RecordController reads it during saves and validates grid/component values. React consumes the returned FormConfigDto; dynamic field definitions/rules come from tenant database tables, not hardcoded in this JSON.

## Root keys
- controllingFields: category, priority, studentStatus, designation. ConfigController trims/deduplicates controlling keys; designation need not appear as top-level static field. RecordController save applicability begins with three hardcoded static parent keys and activates nested dynamic labels through rules; it does not simply use this array.
- fields: ordered six top-level definitions (below).
- componentDefinitions: reusable address definition. No standalone component instance currently declared at top level; addresses grid references it.

## Top-level field metadata
| Key | Label | Type | Required | Default |
|---|---|---|---|---|
| name | Name | text | true | empty string |
| category | Category | list | true | General |
| categoryDependentOptionId | Dependent Category | list | false | null |
| priority | Priority | options | true | Medium |
| studentStatus | Are you a student? | options | true | Yes |
| addresses | Address Details | grid | true | not declared |

Category dataSource: GET, apiCode GET_CATEGORIES, responseMapping.items=items, value=id, label=name. Dependent category dependsOn=["category"], GET, apiCode GET_DEPENDENT_OPTIONS, pathParameters.parentCategoryId="$category", responseMapping.items=items, value=id, label=label. The $ reference binds current parent selection; gateway resolves actual backend route via API Master. The JSON does not contain a hardcoded API URL. Options for priority are Low, Medium, High in order; studentStatus Yes, No in order.

## Grid declaration
addresses: componentKey=address, required=true. Columns in declared order: addressType (Type), addressLine1 (Address), city (City), country (Country), postalCode (Postal Code). Columns are display metadata, not the complete row schema; state and addressLine2 remain child fields. GridMetadataValidator checks references and shape. GridPersistence enforces required effective collection, at most 100 rows and stable ownership IDs, shared child validation and persisted order; these rules are implemented in C#, not encoded as row limits here.

## Reusable address definition
componentDefinitions.address.type=address. Child order and existing values:
| Key | Label | Type | Required | Default | Options |
|---|---|---|---|---|---|
| addressType | Address Type | list | true | empty | Primary, Shipping, Billing, Office, Other |
| addressLine1 | Address Line 1 | text | true | empty | — |
| addressLine2 | Address Line 2 | text | false | empty | — |
| country | Country | list | true | empty | India, USA |
| state | State | text | true | empty | — |
| city | City | text | true | empty | — |
| postalCode | Postal Code | text | true | empty | — |

All child defaults are empty strings; list options are static. No address child dataSource currently configured. ComponentPersistence.ValidateValuesAsync validates required, unknown keys, 4000-character limit and static or supported API options. GridPersistence applies rows with GridKey, InstanceKey and DisplayOrder, uses shared JSON merge; configuration is not saved as user data.

## Flow and dependencies
ConfigController.Get validates metadata, clones fields/components and combines tenant definitions. GetDependentFields validates controlling-field name before querying active rules. RecordController.Put validates metadata, standalone components and grid rows before applying changes and saving. See [controllers](../Controllers/README.md) and [mapping](../Mapping/README.md). React rendering and API request implementation are reviewed in later phases.

## Edge cases
Malformed/missing file can cause configuration errors; not automatically repaired. Required grid checks apply even when grid collection omitted, validating existing effective rows. Optional addressLine2 differs from required fields. Changing keys, types, defaults, options, column order or required flags changes behavior; no such modifications applied.

## Refactoring and verification
Byte-for-byte unchanged. No metadata or tenant DB seed changes. Test UI rendering and saved record behavior using equivalent fixtures, not by mutating baseline config.
