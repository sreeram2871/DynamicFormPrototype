# componentDraft.ts

[Source](../../../web/src/componentDraft.ts) — baseline `253d7543f54f62cd4b5c47dedaeae90be8f5b1fa`.

## Responsibility and function flow
createComponentDraft scopes keys to gridKey.editor, marks instance required, restores own row keys or defaults (null becomes empty). changeDraftValue copies values and clears transitive API descendants. validateComponentDraft runs mandatory validation then length 4000 and API/static option membership, skipping blank/already-invalid values. buildDraftRow preserves original ID and historical keys, replaces configured children from scoped state, never saves remotely.

## Contract and refactoring decision
Source preserved exactly; no signature, ordering, validation, mutation or error changes. See related [types](types/README.md) and [API](api/README.md). Existing behavior is documented rather than redesigned.

## Verification
Compare baseline and branch source blobs. Run existing frontend utility tests and production build in final regression; not executed here.
