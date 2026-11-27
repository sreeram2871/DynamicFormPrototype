# DynamicField.tsx

[Source](../../../../web/src/components/DynamicField.tsx) — baseline `41ddd1ea64fae7270ad5fb7190478a91192c1b95`.

## Responsibilities, props and execution
DynamicFieldProps field/value/optional validationError/onChange. handleInputChange forwards label and currentTarget.value. Lowercases type; calendar/calander/date→date, time→time step1, input/text→time if isTimeFormat includes hh else text, number, textarea, list/dropdown, options/radio, checkbox exact true and String(checked). Unsupported returns null. RequiredMark, FieldError, aria-invalid/describedby; radio/checkbox render their own labels. isTimeFormat checks lowercase includes hh.

## Refactoring decision
Source retained byte-for-byte to preserve JSX whitespace, state lifecycle, accessibility, UI and callback behavior. No runtime changes.

## Verification
Review with final browser regression, including validation, modal focus, option loading, and main-form save. Tests not executed here.
