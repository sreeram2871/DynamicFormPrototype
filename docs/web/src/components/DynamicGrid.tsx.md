# DynamicGrid.tsx

[Source](../../../../web/src/components/DynamicGrid.tsx) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
Props grid, rows, errors, saving, callbacks. Local viewing/deleting and labelSnapshot. Effect resolves API labels sequentially via helper, ignores cancelled results, records snapshot for matching rows/grid references. displayValue returns dash for empty, raw for static, label/unavailable or loading label for API. Table follows configured columns, row index, actions; Add capped at 100; View details all children; Delete confirmation calls parent only; errors filtered by grid prefix. No direct write.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
