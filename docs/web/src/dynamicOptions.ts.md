# dynamicOptions.ts

[Source](../../../web/src/dynamicOptions.ts) — baseline `253d7543f54f62cd4b5c47dedaeae90be8f5b1fa`.

## Responsibility and function flow
OptionsState maps key to FieldOptionsState. orderApiFields builds key map and DFS visit detects duplicates, cycles, missing parents, non-list API sources, undeclared bindings and dependent fields without API. Stable dependency order. affectedApiFields propagates transitively through ordered API fields. loadApiFields copies values/state and sequentially loads selected targets. loadFieldOptions skips missing/loading/disabled/error parents, retains only matching selection, disables empty options, catches errors into state. No freshness management here.

## Contract and refactoring decision
Source preserved exactly; no signature, ordering, validation, mutation or error changes. See related [types](types/README.md) and [API](api/README.md). Existing behavior is documented rather than redesigned.

## Verification
Compare baseline and branch source blobs. Run existing frontend utility tests and production build in final regression; not executed here.
