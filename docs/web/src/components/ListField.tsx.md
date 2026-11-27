# ListField.tsx

[Source](../../../../web/src/components/ListField.tsx) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
FieldProps controlled select; supplied options take precedence over static mapped strings. RequiredMark and FieldError, accessibility attributes, disabled/loading guard, contextual placeholder, network error and empty API options message. onChange key/currentTarget.value.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
