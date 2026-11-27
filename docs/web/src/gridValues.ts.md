# gridValues.ts

[Source](../../../web/src/gridValues.ts) — baseline `253d7543f54f62cd4b5c47dedaeae90be8f5b1fa`.

## Responsibility and function flow
buildGridValues copies configured grid rows and child dictionaries, missing grids empty. toGridPayload emits configured grids and keys only, retains row IDs/order and own nulls, defaults absent keys. removeGridRow filters exact ID locally. validateGrids checks required collection, 100 row max and required nonblank child values with grid.row.field paths. saveLocalGridRow validates configured grid/component, row regex, reserved keys, case-insensitive cross-grid collisions and edit/add limits; copies row and values, replaces in place or appends. No DB writes.

## Contract and refactoring decision
Source preserved exactly; no signature, ordering, validation, mutation or error changes. See related [types](types/README.md) and [API](api/README.md). Existing behavior is documented rather than redesigned.

## Verification
Compare baseline and branch source blobs. Run existing frontend utility tests and production build in final regression; not executed here.
