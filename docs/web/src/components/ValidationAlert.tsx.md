# ValidationAlert.tsx

[Source](../../../../web/src/components/ValidationAlert.tsx) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
Uses Object.values(errors); empty returns null, otherwise role alert, tabIndex -1, count and singular/plural message and list. No validation or focus side effect.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
