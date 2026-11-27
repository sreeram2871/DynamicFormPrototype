# AddressComponent.tsx

[Source](../../../../web/src/components/AddressComponent.tsx) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
AddressComponent receives ComponentProps, derives active requiredness from isComponentActive, renders fieldset disabled during saving, legend required/optional, wide address lines and FieldRenderer for each scoped field with effective required flag.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
