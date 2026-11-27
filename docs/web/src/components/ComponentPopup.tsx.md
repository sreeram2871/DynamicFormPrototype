# ComponentPopup.tsx

[Source](../../../../web/src/components/ComponentPopup.tsx) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
Props grid/original/onCancel/onSave. ComponentPopup uses dialog ref, useComponentDraft and local saveError; mount shows native modal and cleanup closes/restores connected trigger focus. submit clears error, validates draft (null blocks), focuses first invalid enabled input/radio or heading, generates row UUID only for new row, invokes onSave(buildDraftRow), catches local errors. Cancel/Escape prevent default and discard; loading/retry state and validation alert shown; no remote write.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
