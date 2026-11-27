# formRecord.ts

Source: [formRecord.ts](../../../../web/src/types/formRecord.ts). Baseline: `75f32f0aab2ab21878f4f88ae5f7e8803c99af19`.

## Overview
Defines loaded record, save request and flat string-valued frontend state.

## Exported declarations (source order)
| Export | Properties / definition |
|---|---|
| DynamicFieldValue | label, type, format: string; value: string \| null |
| ComponentValue | componentKey, instanceKey: string; values: Record<string, string \| null> |
| FormRecord | name, category, studentStatus, priority: string; categoryId, categoryDependentOptionId: number \| null; dynamicFields: DynamicFieldValue[]; components?: ComponentValue[]; grids?: GridRecord[] |
| SaveDynamicField | label: string; value: string \| null |
| SaveRecordPayload | name, category, studentStatus, priority: string; categoryId, categoryDependentOptionId: number \| null; dynamicFields: SaveDynamicField[]; components?: ComponentValue[]; grids?: GridRecord[] |
| FormValues | Record<string,string> |

DynamicFieldValue includes metadata type/format plus stored value; SaveDynamicField sends only label/value. ComponentValue is instance identity plus child dictionary. FormRecord and SaveRecordPayload share static fields but differ in dynamic-field element type. FormValues represents normalized editable strings, not raw nullable JSON or numeric category IDs.

### Backend contract mapping
DynamicFieldValue ↔ DynamicFieldDto; ComponentValue ↔ ComponentValueDto; FormRecord ↔ FormRecordDto; SaveDynamicField ↔ SaveDynamicFieldDto; SaveRecordPayload ↔ SaveRecordDto. Backend response Components/Grids lists are nonnullable; frontend marks them optional. Backend save DynamicFields nullable, category IDs optional with null defaults, StudentStatus default Yes, component/grid lists nullable with null defaults. Frontend save requires IDs (nullable), StudentStatus and dynamicFields array; optional component/grid properties are not declared nullable. These differences are retained rather than unified. Backend DataAnnotations on Name/Category/Priority are runtime validation, not expressed by string types.

## Dependencies and consumers
Type-only GridRecord import. formApi.getRecord returns FormRecord|null; saveRecord takes SaveRecordPayload and returns FormRecord. formValues.buildInitialValues and toSavePayload translate raw records and string state. gridValues builds grid state; componentMetadata, dynamicOptions and formValidation use FormValues.

## Refactoring decision
No source change.

## Contract boundaries and edge cases
Null child values, omitted dictionary keys and omitted component/grid collections differ at persistence boundary. Frontend types do not enforce required nonblank strings or tenant ownership. TypeScript optional member does not mean JSON null is accepted by declared type. No runtime validation or coercion introduced.

## Verification and deferred work
Static source comparison only. Build, lint, runtime tests and API calls not executed. Do not change optionality, nullability, discriminants or DTO names without separate approval. See [module checklist](README.md).
