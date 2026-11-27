# formValidation.ts

[Source](../../../web/src/formValidation.ts) — baseline `253d7543f54f62cd4b5c47dedaeae90be8f5b1fa`.

## Responsibility and function flow
getValidationFields excludes scoped components from base list, includes visible dynamic fields only nonstatic, appends component children with instance labels and active requiredness. validateForm uses null-prototype errors, exact true for checkbox and trimmed nonblank for others, returns first invalid key. mapServerErrors matches exact then case-insensitive key with categoryId alias, concatenates messages and separates unmatched general messages.

## Contract and refactoring decision
Source preserved exactly; no signature, ordering, validation, mutation or error changes. See related [types](types/README.md) and [API](api/README.md). Existing behavior is documented rather than redesigned.

## Verification
Compare baseline and branch source blobs. Run existing frontend utility tests and production build in final regression; not executed here.
