# fieldProps.ts

[Source](../../../../web/src/components/fieldProps.ts) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
SelectOption value/label strings. FieldProps required field FormField, value string, onChange(key,value) callback; optional options SelectOption[], disabled/loading booleans, error/validationError strings. Preserves exact optionality.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
