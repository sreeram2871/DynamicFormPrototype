# ComponentRenderer.tsx

[Source](../../../../web/src/components/ComponentRenderer.tsx) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
ComponentRenderer checks own registry property for component.type, throws for unsupported type, renders registered implementation with shared props. Metadata cannot dynamically import code.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
