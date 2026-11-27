# gridLabels.ts

[Source](../../../web/src/gridLabels.ts) — baseline `253d7543f54f62cd4b5c47dedaeae90be8f5b1fa`.

## Responsibility and function flow
resolveGridLabels returns empty object without API fields; otherwise sequentially processes rows using original child values, loadApiFields and exact option match, returns row-keyed label map with raw + ' (unavailable)' fallback or em dash for empty. Does not modify row or save data.

## Contract and refactoring decision
Source preserved exactly; no signature, ordering, validation, mutation or error changes. See related [types](types/README.md) and [API](api/README.md). Existing behavior is documented rather than redesigned.

## Verification
Compare baseline and branch source blobs. Run existing frontend utility tests and production build in final regression; not executed here.
