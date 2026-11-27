# validation.ts

Source: [validation.ts](../../../../web/src/types/validation.ts). Baseline: `75f32f0aab2ab21878f4f88ae5f7e8803c99af19`.

## Overview
Declares frontend validation inputs/results and subset of server Problem Details consumed by the API client.

## Exported declarations (source order)
| Export | Properties / definition |
|---|---|
| ValidationField | key: string; label: string; required: boolean; type: string |
| FieldErrors | Record<string,string> |
| ValidationResult | isValid: boolean; errors: FieldErrors; firstInvalidField: string \| null |
| ApiProblemDetails | title?: string; status?: number; detail?: string; code?: string; errors?: Record<string,string[]>; field?: string |

ValidationField is normalized validation metadata. FieldErrors maps field keys to single display messages; ValidationResult includes first invalid key or null. ApiProblemDetails has six optional fields; errors contains arrays of strings, unlike FieldErrors. This is a partial transport shape, not a complete RFC Problem Details schema. Backend can also return type, instance, fields extension and other metadata not declared here.

## Dependencies and consumers
No imports. formValidation.getValidationFields produces ValidationField[], validateForm returns ValidationResult and mapServerErrors transforms server message arrays into FieldErrors plus general messages. formApi.ApiError retains HTTP status and ApiProblemDetails, readApiError parses errors or fallback. ComponentProps and gridValues use FieldErrors.

## Refactoring decision
No source change.

## Contract boundaries and edge cases
Optional error fields remain optional; no conversion of error arrays to a string at type layer. Server may provide undocumented extensions. Type assertions do not prove response JSON shape; no new runtime validation or error normalization added.

## Verification and deferred work
Static source comparison only. Build, lint, runtime tests and API calls not executed. Do not change optionality, nullability, discriminants or DTO names without separate approval. See [module checklist](README.md).
