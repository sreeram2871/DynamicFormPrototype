# App.tsx

[Source](../../../web/src/App.tsx) — baseline `76eedd28e87dcbb8f1b7296410ad69e99a35687b`.

## Responsibilities
Root form orchestration. Module-level isStatic is true except query static=false; Notice holds success/error and text. No direct business API URLs.

## Functions and lifecycle
- resolveParentValue: returns selected string except category (case-insensitive key), where numeric ID maps to category name, missing mapping becomes empty.
- resolveVisibleFields: traverses controllingFields in declared order; only static or already-visible dynamic parents qualify. Fetches nonempty selection rules sequentially; merges by definition ID, rejects conflicting requiredness, tracks visible labels case-insensitively, sorts by displayOrder then localeCompare label. Single pass, unlike backend iterative traversal.
- App state: config, values, grids, visible fields, options, initial error, saving/loading/errors/notices, saveAttempted, focus. Refs maintain latest values/options/grids, save guard, conditional guard/error and request identifiers. Client validation after first attempt; combines current field errors and grid errors, preserves server messages as coded.
- Focus effect: target ID if enabled, otherwise enabled named radio, otherwise validation summary; reset focus key.
- refreshVisibleFields: increments dependency request ID, marks loading, clears previous error/notice; only latest response updates visible definitions and filters server errors; failure clears dynamic fields, retains base/grid errors, sets notice; latest finally clears loading. Hidden values retained.
- Mount load: Promise.all config and record; resolve metadata using registry; load independent options; map category IDs; initialize saved values; normalize master selections; load dependent options in graph order; resolve dynamic visibility only nonstatic; restore grids and publish state/refs if not cancelled. Cleanup marks cancelled, invalidates dependency and option identifiers.
- handleChange: guard saving/config, copy current values, discover transitive API descendants, clear relevant server errors and descendant values/options, increment per-field request IDs, schedule eligible lookups, refresh conditional fields when relevant in dynamic mode.
- refreshFieldOptions: await loader using latest refs; discard stale ID, merge only current field into latest state.
- handleDeleteGridRow: guarded local removal, clear grid-prefixed errors/notice.
- handleSaveGridRow: guard config/save; saveLocalGridRow validates identity/limit; update local ref/state; clear grid/row errors. No HTTP write.
- handleSubmit: guard pending/saving/errors, mark attempted and clear old messages, validate current fields then grids, focus first error. Build payload (empty visible dynamic list in static mode), await saveRecord, rebuild grids/values, reset errors and notice success. On ApiError 400/422 map explicit field or known student/category/dependent codes; split grid errors, map remaining errors and focus first applicable control or grid; unmatched errors become notice. Other errors use general message. Finally release save guard.
- Render: heading, initialization/error, DynamicForm with state and callbacks, conditional error/notice. Default export App.

## Refactoring decision
Source unchanged. State/ref sequencing, effect dependencies, conditional traversal, UI, callbacks and error handling deliberately preserved. Runtime regression pending.
