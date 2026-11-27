# componentConfig.ts

Source: [componentConfig.ts](../../../../web/src/types/componentConfig.ts). Baseline: `75f32f0aab2ab21878f4f88ae5f7e8803c99af19`.

## Overview
Defines reusable metadata, form-item union, resolved standalone instances and renderer props.

## Exported declarations (source order)
| Export | Properties / definition |
|---|---|
| ComponentDefinition | type: string; fields: FormField[] |
| ComponentInstance | key: string; label: string; type: 'component'; componentKey: string; required: boolean |
| FormItem | FormField \| ComponentInstance \| GridConfig |
| ResolvedComponent | instance: ComponentInstance; type: string; fields: FormField[] |
| ComponentProps | component: ResolvedComponent; values: FormValues; optionsState: OptionsState; fieldErrors: FieldErrors; saving: boolean; onChange: (key: string, value: string) => void |

ComponentDefinition describes reusable child fields; ComponentInstance refers to a definition by componentKey and identifies an instance by key. FormItem is a discriminated union: primitive types, component, grid. ResolvedComponent carries both the original instance and resolved type/fields. ComponentProps is the UI boundary; values and options/error state supplied by caller; callback accepts a string key and value, returns void. saving is a boolean, not a persistence operation.

## Dependencies and consumers
Type-only imports FormField, FormValues, OptionsState, FieldErrors, GridConfig. The type-only dependency cycle with formConfig/gridConfig is erased at runtime. componentMetadata.resolveFormMetadata builds ResolvedComponent values; scopeComponentFields and isComponentActive operate on metadata and values. ComponentProps is intended for the component rendering boundary; renderer implementation review deferred. Backend FormConfigDto uses raw JsonElement for fields/componentDefinitions, not a separate C# component metadata DTO.

## Refactoring decision
No source changes; import locations and order retained.

## Contract boundaries and edge cases
No runtime validation is supplied by interfaces. ComponentDefinition.type is unrestricted string, while ComponentInstance.type is literal component. Keep the original type distinction; component instance does not itself declare child fields. No optional members in these interfaces.

## Verification and deferred work
Static source comparison only. Build, lint, runtime tests and API calls not executed. Do not change optionality, nullability, discriminants or DTO names without separate approval. See [module checklist](README.md).
