# TR-09 — Unified Core + Project Save: implementation handoff

Branch: `feature/tr-09-unified-project-save`. Do not merge into `master` without explicit approval.

## Scope

TR-09 introduces a project-aware unified save for the existing tenant-owned Core record and a metadata-selected Remote project. Core-only save and TR-07 legacy multipart routes remain available. This feature uses one EF Core SQL Server transaction for Core and project database writes. Local file operations are **not** covered by the SQL transaction.

## Execution order

1. `App.handleSubmit()` validates Core and grids, then calls `extensions.beforeSave()`.
2. `extensions.getProjectSaveData()` captures a detached snapshot of the Remote draft. No configured project uses the existing `saveRecordWithFiles()` path.
3. `buildUnifiedSavePayload()` creates the JSON envelope with `submissionId`, `productData`, `projectData`, and `projectContext`.
4. `saveUnifiedRecordWithFiles()` sends one multipart POST via `FORM_SAVE_WITH_PROJECT_AND_FILES`, with JSON `payload`, `attachmentChanges`, and file sections.
5. `RecordController.SaveWithProjectAndFiles()` uses `MultipartRecordReader.ReadAsync(..., unified: true)` to stage files and parse metadata.
6. `UnifiedSaveOrchestrator.ExecuteAsync()` checks the active tenant project and registered strategy, validates metadata-owned field keys, and begins a Serializable SQL transaction.
7. Existing `RecordController.SaveCoreAsync()` validates and saves the Core record; `CoreRecordPersistence.ApplyAndSaveAsync()` applies Core fields, grids, components, and attachment metadata using the shared DbContext.
8. `ProjectSaveStrategyRegistry.Resolve()` selects the registered project handler. `ProjectRecordWriter.UpsertAsync()` writes project JSON to `ProjectRecordData` using the same DbContext and SQL transaction.
9. On success, the orchestrator commits SQL, completes staged attachment bookkeeping, and returns the saved Core record. On rejection it rolls back. On uncertain commit it retains files for reconciliation rather than deleting possibly committed files.
10. The UI refreshes Core values and saved attachment list, then invokes `extensions.afterSave()`.

## Persistence and migration

`ProjectRecordData` has `Id`, `TenantId`, `FormRecordId`, `ProjectCode`, and `ValuesJson`. It has a tenant+record+project unique index, tenant-scoped FK to `FormRecords`, and JSON check constraint. Migration: `20261224120000_AddProjectRecordData.cs`. **No migration has been run from the GitHub connector.** The API currently calls `Database.MigrateAsync()` on startup, so starting this branch against an existing DB can apply pending migrations. Back up and use the migration verification database first.

The API Gateway script `database/Register-TR09-UnifiedSave.sql` is **manual**; it adds `FORM_SAVE_WITH_PROJECT`, `FORM_SAVE_WITH_PROJECT_AND_FILES`, and `GET_PROJECT_RECORD` mappings. Confirm configured target host and port before execution.

## Read and update

`GET_PROJECT_RECORD` resolves the tenant's active project and returns stored project values. `useProjectExtensions()` merges persisted values with the configured draft before running Remote `onLoad`. Project save uses an upsert, so repeat edits to the current tenant record update its project JSON.

## Reliability boundaries and open issues

- A tenant-scoped `FormSaveSubmissions` receipt is now written inside the same SQL transaction. Identical `submissionId` + request fingerprints return the committed response; reuse with changed payload returns conflict. The fingerprint includes attachment metadata but **not file contents**. It is not a guarantee of exactly-once filesystem effects or byte-level deduplication.
- SQL rollback cannot undo filesystem operations. Staged/promoted file reconciliation remains operationally necessary, especially for uncertain commits.
- The active tenant project and project-owned keys are validated server-side, but prototype tenant headers are not a substitute for authenticated user authorization in production.
- Concurrency protection is primarily Serializable transaction isolation; rowversion-based optimistic concurrency and execution-strategy retries are not implemented.
- A Remote `onLoad` calculation may overwrite restored values for fields it updates. Confirm expected edit behavior for each configured extension.
- `afterSave` is a post-commit UI extension hook. Its failure must not be mistaken for a database rollback.
- No automated test cases were added, per request. Build and runtime verification are **not claimed**.

## Manual build and deployment verification (no test cases added)

On a machine with the repository and .NET 8 SDK:

```bash
dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj
cd web
npm ci
npm run build
```

Use a dedicated migration verification database and review generated SQL before starting the API. Verify the configured gateway mappings point to the correct local API port. Confirm Core-only and unified save flows manually before production deployment.

## Delivery status

Source work through Phase 15 and this documentation is committed on the feature branch. A compilation-only GitHub Actions workflow is configured at `.github/workflows/tr09-build.yml`, but no successful workflow run has been observed. Build, migration execution, end-to-end verification, and final deployment readiness remain open. **Do not merge to master** until these issues are resolved and the user explicitly approves the merge.

## Phase 16 build verification status

The feature branch now contains a GitHub Actions workflow for backend and frontend **builds only** (no automated tests). As of the latest inspection the GitHub Actions API reported **zero runs** for this branch. Builds therefore remain **unverified**; run the documented commands locally if Actions is unavailable.

## Phase 15 idempotency migration

Migration `20261224130000_AddFormSaveSubmissions.cs` creates the tenant-scoped receipt table. The UI retains a submission ID when retrying an unchanged payload. Confirm that the new migration is applied to the verification database before using unified save endpoints. SQL Server and local file storage do not share a transaction; reconcile uncertain commits before retrying file operations.
