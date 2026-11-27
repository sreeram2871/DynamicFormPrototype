# gridMetadata.ts

[Source](../../../web/src/gridMetadata.ts) — baseline `253d7543f54f62cd4b5c47dedaeae90be8f5b1fa`.

## Responsibility and function flow
resolveGridMetadata checks grid/component keys length <=100, nonempty columns, exact child references, duplicate columns and nonblank labels, validates child dependency graph with orderApiFields, returns original instance and definition references. Caller validates broader shape.

## Contract and refactoring decision
Source preserved exactly; no signature, ordering, validation, mutation or error changes. See related [types](types/README.md) and [API](api/README.md). Existing behavior is documented rather than redesigned.

## Verification
Compare baseline and branch source blobs. Run existing frontend utility tests and production build in final regression; not executed here.
