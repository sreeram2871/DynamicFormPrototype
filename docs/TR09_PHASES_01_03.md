# TR-09 — Unified Core + Project Save: Phases 01–03

Status: Phases 01–03 implemented on `feature/tr-09-unified-project-save`. Database changes, gateway/API changes and replacement of existing save execution are intentionally deferred. No automated test cases are introduced.

## Phase 01 — Verified baseline and impact

- Existing frontend: `web/src/App.tsx` owns the Core form values and `handleSubmit()` calls `extensions.beforeSave(valuesRef.current)` before `saveRecordWithFiles()`.
- Existing transport: `web/src/api/formApi.ts` sends `FormData` containing `payload`, `attachmentChanges` and uploaded file parts to `FORM_SAVE_WITH_FILES` using PUT.
- Remote draft ownership: `web/src/extensions/useProjectExtensions.ts` stores the latest Remote data in `draftRef.current`. `changeDraft()` publishes `form:valuesChanged`; `beforeSave()` runs configured Remote validation methods.
- Remote metadata: `web/src/extensions/metadata.ts` validates project code, tenant, contract version and metadata-owned draft fields; the shared contract is v1.
- Existing backend: `RecordController.PutWithFiles()` creates a Serializable EF Core transaction around the current Core/attachment workflow and calls `SaveCoreAsync()`.
- **Critical design constraint:** `AppDbContext` currently configures `FormRecords.TenantId` as unique and `FormRecords.Id` with `ValueGeneratedNever()`. TR-09 must retain these semantics unless the record ownership model is explicitly redesigned in a later phase. Do not assume newly created IDs per submission.
- Phase 01 is a source-code baseline review only; no local runtime build or SQL database inspection was performed by the GitHub connector.

## Phase 02 — Proposed unified contract (no new API calls yet)

`web/src/types/unifiedSave.ts` declares `UnifiedSavePayload` with:

- `submissionId`: caller-generated stable identifier for a future idempotent save.
- `productData`: the **existing** `SaveRecordPayload` shape; retain its dynamic fields, grid and component fields.
- `projectData`: independently captured project draft field values, or null if no project is configured.
- `projectContext`: `projectCode` and `contractVersion`, or null for Core-only mode.

`buildUnifiedSavePayload()` copies the Core payload and project values into a detached snapshot so subsequent form edits cannot mutate the pending save request. Tenant identity stays in the existing tenant-aware transport, and server authorization remains mandatory.

The future backend should validate both contract segments, authorize project ownership and choose a trusted server-registered save handler. Neither the frontend project code nor the event bus authorizes backend execution. The eventual API code `FORM_SAVE_WITH_PROJECT` and SQL transaction implementation belong to later phases.

## Phase 03 — Remote data collection contract

- `web/src/extensions/contracts.ts` defines `ProjectSaveData` (`projectCode`, `contractVersion`, `values`).
- `useProjectExtensions()` now returns `getProjectSaveData()`, a direct read of a detached `draftRef.current` snapshot.
- With extensions disabled or no project configured, the method returns null.
- If Remote initialization, validation or background execution makes project data unready, the method fails closed instead of returning a potentially stale snapshot.
- The existing `changeDraft()`, `beforeSave()`, event bus and `afterSave()` behavior is unchanged.
- The Core will invoke `getProjectSaveData()` **after** `beforeSave()` when the unified API is wired in Phase 13; until then, the legacy `FORM_SAVE_WITH_FILES` save path continues unchanged.

## Deferred decisions and safeguards

1. Phase 04 must design project tables against actual Core tenancy and ID semantics, including create versus update behavior and foreign-key ownership.
2. Phases 05–11 introduce backend DTOs, handler registry, orchestration and gateway routing. Nothing in Phases 01–03 persists Remote draft data.
3. Phase 12 must preserve the existing attachment workflow, noting that filesystem operations are not covered by a SQL database transaction.
4. Phase 13 will connect `buildUnifiedSavePayload()` to the live Save button only when the server endpoint exists; this avoids premature runtime failures.
5. Existing `master` code remains untouched; no merge, tests, migrations, gateway mappings or database changes are part of this increment.
