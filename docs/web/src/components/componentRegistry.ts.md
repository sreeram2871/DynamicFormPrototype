# componentRegistry.ts

[Source](../../../../web/src/components/componentRegistry.ts) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
Frozen Readonly<Record<string,ComponentType<ComponentProps>>> registry maps address to AddressComponent. Explicit supported implementation list used by metadata and renderer.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
