# gridConfig.ts

Source: [gridConfig.ts](../../../../web/src/types/gridConfig.ts). Baseline: `75f32f0aab2ab21878f4f88ae5f7e8803c99af19`.

## Overview
Declares grid rendering metadata and a resolved reusable component reference.

## Exported declarations (source order)
| Export | Properties / definition |
|---|---|
| GridColumn | key: string; label: string |
| GridConfig | key: string; label: string; type: 'grid'; componentKey: string; required: boolean; columns: GridColumn[] |
| ResolvedGrid | instance: GridConfig; definition: ComponentDefinition |

GridColumn references a child field key and display label. GridConfig discriminates grid items from primitives and standalone components; columns retain declaration order and are not the full row definition. ResolvedGrid associates instance with reusable definition. No optional properties or runtime functions.

## Dependencies and consumers
Type-only ComponentDefinition import. FormItem includes GridConfig; FormConfig.grids may hold ResolvedGrid[]. gridMetadata.resolveGridMetadata returns ResolvedGrid; componentMetadata.resolveFormMetadata assembles resolved grids. Backend Config/form-config.json currently has addresses grid with address definition; FormConfigDto carries raw fields/componentDefinitions JsonElements. GridMetadataValidator validates configured identifiers, child references and columns.

## Refactoring decision
Expanded inline GridColumn interface across lines while retaining its semicolon separator; inserted blank lines between declarations. No member, type or export changes.

## Contract boundaries and edge cases
No constraint for nonempty columns, valid references or maximum row count in type; runtime validators enforce existing requirements. Required grid metadata is distinct from persisted row collection.

## Verification and deferred work
Static source comparison only. Build, lint, runtime tests and API calls not executed. Do not change optionality, nullability, discriminants or DTO names without separate approval. See [module checklist](README.md).
