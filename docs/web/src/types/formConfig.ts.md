# formConfig.ts

Source: [formConfig.ts](../../../../web/src/types/formConfig.ts). Baseline: `75f32f0aab2ab21878f4f88ae5f7e8803c99af19`.

## Overview
Defines static field metadata, tenant dynamic definitions, option API contracts and raw versus resolved form configuration.

## Exported declarations (source order)
| Export | Properties / definition |
|---|---|
| FieldType | 'text' \| 'list' \| 'options' |
| FormField | key, label: string; type: FieldType; required: boolean; default: string \| null; options?: string[]; dependsOn?: string[]; dataSource?: ApiConfiguration |
| CategoryOption | id: number; name: string |
| DependentOption | id, parentCategoryId: number; value, label: string; displayOrder: number |
| PagedResponse<T> | items: T[]; page, limit, total: number |
| DynamicFieldConfig | id: number; label, title, type, format: string; required: boolean; default: string \| null; options: string[] \| null; displayOrder: number |
| RawFormConfig | fields: FormItem[]; componentDefinitions?: Record<string, ComponentDefinition>; dynamicFields: DynamicFieldConfig[]; controllingFields: string[] |
| FormConfig | fields: FormField[]; items?: FormItem[]; components?: ResolvedComponent[]; grids?: ResolvedGrid[]; dynamicFields: DynamicFieldConfig[]; controllingFields: string[]; categories: CategoryOption[] |
| FieldOption | value: string; label: string |
| ApiConfiguration | method: 'GET'; apiCode?: string; url?: string; pathParameters?: Record<string,string>; queryParameters?: Record<string,string>; responseMapping: { items: string; value: string; label: string } |
| FieldOptionsState | options: FieldOption[]; loading: boolean; disabled: boolean; error?: string |

FieldType restricts primitive metadata; DynamicFieldConfig.type remains string for database-defined types. FormField.options is optional, while DynamicFieldConfig.options is required but nullable. RawFormConfig models API JSON; FormConfig adds normalized primitive fields and categories and optional resolved items/components/grids. FieldOption uses string value even when transport category ID is number. ApiConfiguration permits only literal GET at compile time, includes optional API code and legacy URL; metadata maps item array and value/label property names. Parameter dictionaries contain string bindings. FieldOptionsState holds UI options and flags, optional error message.

### Backend contract mapping
CategoryOption ↔ CategoryDto; DependentOption ↔ DependentOptionDto; PagedResponse<T> ↔ PagedResponseDto<T>; DynamicFieldConfig ↔ DynamicFieldDefinitionDto; RawFormConfig ↔ FormConfigDto (componentDefinitions is required JsonElement in C#, optional on frontend for compatibility). All use existing camelCase JSON member names. FormConfig and FieldOptionsState are frontend-only shapes.

## Dependencies and consumers
Type-only imports ComponentDefinition, FormItem, ResolvedComponent and ResolvedGrid. formApi.getConfig returns RawFormConfig, getDependentFields returns DynamicFieldConfig[], requestJson uses PagedResponse; executeConfiguredApi consumes ApiConfiguration and returns FieldOption[]. componentMetadata.resolveFormMetadata converts raw config to FormConfig. dynamicOptions uses FormField, FieldOption, FieldOptionsState and exports OptionsState. formValues/formValidation use FormConfig and DynamicFieldConfig. gridMetadata and gridValues use resolved shapes.

## Refactoring decision
Removed the blank line between the two type import declarations. No names, import order, export, interface member, union or literal changed.

## Contract boundaries and edge cases
Type declarations do not validate JSON. ApiConfiguration does not require one of apiCode/url at type level; runtime executor restricts known options. Frontend optional definitions deliberately differ from backend required JsonElement. Preserve null versus missing values and number versus string IDs.

## Verification and deferred work
Static source comparison only. Build, lint, runtime tests and API calls not executed. Do not change optionality, nullability, discriminants or DTO names without separate approval. See [module checklist](README.md).
