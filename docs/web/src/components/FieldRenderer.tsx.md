# FieldRenderer.tsx

[Source](../../../../web/src/components/FieldRenderer.tsx) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
Props omit component from ComponentProps and add field. Builds shared value/error/change props. Switch text/options/list; list gets API options or static fallback, saving or disabled state, loading/error. No extra default or validation.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
