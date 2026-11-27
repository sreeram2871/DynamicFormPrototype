# useComponentDraft.ts

[Source](../../../../web/src/hooks/useComponentDraft.ts) — baseline `76eedd28e87dcbb8f1b7296410ad69e99a35687b`.

## Responsibilities
One mounted popup's isolated draft, options, loading and attempted-validation state; no database writes. Initializes via createComponentDraft once; refs retain latest values/options/loading, generation and active flag. Derived errors after attempted; optionError checks state errors.

## Functions
- refresh(targets,snapshot,previous): increment generation; mark targets loading/disabled; loadApiFields sequentially; ignore inactive or outdated result. Merge only targeted values into current draft; preserve selections if own or parent lookup failed. Publish options and release loading.
- Mount effect: set active, refresh all ordered API fields; cleanup deactivates and increments generation. One editor session per mount; dependencies deliberately unchanged.
- change(key,value): changeDraftValue clears descendants; update ref/state. If affected, include already-loading fields in targets, remove stale target states from previous snapshot, refresh.
- retry(): reload all API fields from latest values and empty previous state.
- validate(): set attempted, return null if loading or option error, otherwise validateComponentDraft on latest refs.
- Return component, values, options, errors, loading, optionError, change, retry, validate.

## Refactoring decision
No source change. Preserve generation checks, mount semantics, stale-response handling, failed-option recovery and local-only editing. Test in final regression.
