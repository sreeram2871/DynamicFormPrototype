# componentMetadata.ts

[Source](../../../web/src/componentMetadata.ts) — baseline `253d7543f54f62cd4b5c47dedaeae90be8f5b1fa`.

## Responsibility and function flow
checkField validates primitive key regex, type, label, required/default, option/dependency arrays. scopeBindings copies into null-prototype map, scopes $ references only to known children. scopeComponentFields qualifies keys, dependencies and bindings then validates graph. resolveFormMetadata reserves case-insensitive dynamic labels and item keys, validates definitions/children, resolves grids separately and standalone scoped children into flat fields, rejects cross-instance SQL controllers/base dependencies and grid controlling keys, returns raw spread plus fields/items/components/grids/categories. isComponentActive uses required or nonblank child. No metadata mutation intended; original primitive references retained.

## Contract and refactoring decision
Source preserved exactly; no signature, ordering, validation, mutation or error changes. See related [types](types/README.md) and [API](api/README.md). Existing behavior is documented rather than redesigned.

## Verification
Compare baseline and branch source blobs. Run existing frontend utility tests and production build in final regression; not executed here.
