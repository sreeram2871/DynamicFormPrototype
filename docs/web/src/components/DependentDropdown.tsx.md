# DependentDropdown.tsx

[Source](../../../../web/src/components/DependentDropdown.tsx) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
Controlled value/options/disabled/loading/onChange props. Select uses categoryDependentOptionId, disables when loading or disabled, converts numeric option IDs to strings, displays contextual placeholder and empty-options message. Retained even if no active caller.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
