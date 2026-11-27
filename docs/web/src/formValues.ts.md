# formValues.ts

[Source](../../../web/src/formValues.ts) — baseline `253d7543f54f62cd4b5c47dedaeae90be8f5b1fa`.

## Responsibility and function flow
buildInitialValues resolves saved category ID then name/default, converts IDs to strings, restores static defaults, initializes extra fields, restores all dynamic labels (existing record missing value becomes empty), restores matching component child keys only. toSavePayload converts category ID to integer or null, resolves category name, converts dependent ID with Number, defaults studentStatus via ||, emits configured components and grids, maps visible dynamic empty/undefined to null. No API calls.

## Contract and refactoring decision
Source preserved exactly; no signature, ordering, validation, mutation or error changes. See related [types](types/README.md) and [API](api/README.md). Existing behavior is documented rather than redesigned.

## Verification
Compare baseline and branch source blobs. Run existing frontend utility tests and production build in final regression; not executed here.
