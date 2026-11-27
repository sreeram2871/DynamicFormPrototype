# DynamicForm.tsx

[Source](../../../../web/src/components/DynamicForm.tsx) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
Props carry resolved config, values, visible fields, option/error state, mode/loading/saving, grid callbacks and submit. Local editor holds grid key/original; openEditor refuses saving/active editor/missing edit target. Main form noValidate, prevents default and blocks submit during editor. Render primitive items, conditional fields only nonstatic and not loading, standalone components, grids, save button guarded by saving/loading/editor. Popup outside form; onSave calls grid callback with editing flag before closing; cancel clears editor.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
