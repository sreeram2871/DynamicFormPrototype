# Dynamic Form Prototype — Feature development

This guide covers implemented TR-01 through TR-06 and the recommended process for future increments. Requirements are consolidated in the [BRD](Business%20Requirements%20Document%20Dynamic%20Form%20Prototype.md); detailed execution is in [END_TO_END_FLOW.md](END_TO_END_FLOW.md).

## Feature catalog
| Requirement | Objective | Main implementation | Acceptance check |
|---|---|---|---|
| TR-01 | Generic metadata-driven API lists and conditional fields | form-config.json, dynamicOptions.ts, App.tsx, category/config controllers and SQL rules | Parent change clears child, correct options/visibility, stale responses ignored |
| TR-02 | Mandatory field alerts | formValidation.ts, ValidationAlert, field renderers, server validation | Invalid save blocked, red error/focus, valid correction accepted |
| TR-03 | Reusable components and popup | componentDefinitions, componentMetadata, componentRegistry, ComponentPopup, useComponentDraft | Add/edit isolated draft, required children validated, cancel discards |
| TR-04 | Dynamic grids and persistence | DynamicGrid, gridValues, grid mapping/persistence, FormComponentValues | Stable IDs/order, local draft then main save, reload without duplicates |
| TR-05 | Final save and tenant isolation | RecordController, mapping, EF context, tenant middleware | One current record per tenant, correct child ownership, hidden values preserved |
| API Gateway | Dynamic API-code routing | ApiMaster, ApiRoutingService, ApiProxyService | Correct tenant/code/method, allowed origins, no browser hardcoded targets |
| TR-06 | Format-independent file streaming | upload modal, uploadFile, gateway, FileUploadController, FileStreamService | Original hash/count match, incremental forwarding, limits and notifications |

All features are merged in baseline master. Full runtime regression is not certified; record actual results.

## Feature-specific implementation notes
**TR-01:** Add supported metadata fields and dataSource/dependsOn bindings; use existing controllingFields and active tenant SQL rules. New arbitrary target URLs are not allowed. Check dependency cycles, missing parents, response mapping and races.
**TR-02:** Requiredness comes from current metadata/effective rules. Client alerts are usability checks, not the sole validation layer. Hidden fields must not block valid submission.
**TR-03:** Define reusable component metadata once, scope instances independently and use explicit registry. A grid popup validates drafts before passing local row values to parent.
**TR-04:** Grid metadata selects component and display columns; retain all child fields, not just displayed ones. Current address grid requires at least one row, maximum 100. Save only at main form boundary.
**TR-05:** Validate tenant/category/child ownership and applicable rules server-side. Preserve static/dynamic mode behavior and component ownership. No claim that tenant selection provides authentication.
**TR-06:** Browser uses multipart default; raw API remains for technical clients. No parsing or file persistence. Top-right modal closes on success and shows five-second green notification; retry inside popup on failure. Another file requires reopening. UI and backend validation are independent.

## Future feature workflow
1. Capture business requirement, scope, non-goals, acceptance criteria and compatibility constraints.
2. Review current master, metadata, API contracts, database schema and affected tests. Confirm design before changing architecture or schema.
3. Create a dedicated feature branch from current master. Record baseline builds/tests and any pre-existing issues.
4. Implement in small cohesive commits using current conventions. Keep configuration/seed changes idempotent where applicable and document migration implications.
5. Author positive, negative, boundary, cancellation, concurrency and tenant tests as appropriate. Validate unit, API, SQL and UI behavior plus existing features.
6. Update the consolidated guides, BRD and end-to-end flow only where affected. Avoid standalone per-phase Markdown clutter.
7. Open PR, review diff and conflicts, record actual test evidence and unresolved risks. Merge only after explicit owner approval; verify master and rerun smoke tests.

## Regression evidence
Use [docs/FINAL_REGRESSION.md](docs/FINAL_REGRESSION.md) for the detailed existing test matrix. For each requirement record test ID, commit, fixture/tenant, expected, actual, pass/fail/blocked and evidence. Verify no database writes from local popup edits or file-only uploads. Use the streaming probe to demonstrate upstream consumption before client completion, not just checksum equality. Keep production authentication, file storage and semantic file import separate from current scope.
