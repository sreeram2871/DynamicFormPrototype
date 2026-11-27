# TextField.tsx

[Source](../../../../web/src/components/TextField.tsx) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
Controlled text input with metadata key/label/required, validation styling/aria attributes and FieldError; onChange uses event target value. No local validation or network. BOM preserved.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
