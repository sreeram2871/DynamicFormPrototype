# TR-09 — Database and API Gateway rollout checklist

> Preparation only. No database connection or SQL execution was performed by ChatGPT. Work against a dedicated verification database first. Do not merge this branch to master without approval.

## 1. Preflight

- Confirm the working branch is `feature/tr-09-unified-project-save`.
- Back up the target SQL Server database.
- Check `api/DynamicForm.Api/appsettings*.json` or environment configuration for `ConnectionStrings:DefaultConnection`; do not put credentials in source control.
- Confirm the business API host/port, gateway URL, and intended tenant IDs.
- The API's `Program.cs` calls `Database.MigrateAsync()` on startup. **Do not start it against a production database before reviewing the migrations.**

## 2. Build and migration review

```powershell
git checkout feature/tr-09-unified-project-save
dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj -c Release
# With dotnet-ef installed and a verification connection configured:
dotnet ef migrations list --project api/DynamicForm.Api --startup-project api/DynamicForm.Api
dotnet ef migrations script --idempotent --project api/DynamicForm.Api --startup-project api/DynamicForm.Api -o tr09-review.sql
```

Inspect the generated SQL before execution. Expected new migrations:

- `20261224120000_AddProjectRecordData`: `ProjectRecordData`, tenant+record FK, unique index, JSON constraint.
- `20261224130000_AddFormSaveSubmissions`: tenant-scoped submission receipt table.

For the verification database only, apply the reviewed script in SSMS, or start the API knowing it automatically migrates its configured database.

## 3. Gateway mapping

Review and execute `database/Register-TR09-UnifiedSave.sql` in the same verification database used by the gateway. Edit `@BusinessApiBaseUrl` to the actual business API base URL first. The script adds only missing tenant/code/method combinations and does not overwrite existing mappings. Verify any pre-existing mappings separately, including `IsActive` and `TargetUrl`.

Expected mappings:

| ApiCode | Method | Business route |
| --- | --- | --- |
| FORM_SAVE_WITH_PROJECT | POST | /api/v1/form-records/current/with-project |
| FORM_SAVE_WITH_PROJECT_AND_FILES | POST | /api/v1/form-records/current/with-project-and-files |
| GET_PROJECT_RECORD | GET | /api/v1/form-records/current/project |

## 4. Read-only SQL verification

```sql
SELECT MigrationId FROM dbo.__EFMigrationsHistory
WHERE MigrationId IN ('20261224120000_AddProjectRecordData', '20261224130000_AddFormSaveSubmissions')
ORDER BY MigrationId;

SELECT OBJECT_ID('dbo.ProjectRecordData', 'U') AS ProjectRecordDataTable,
       OBJECT_ID('dbo.FormSaveSubmissions', 'U') AS FormSaveSubmissionsTable;

SELECT TenantId, ApiCode, HttpMethod, TargetUrl, IsActive
FROM dbo.ApiMaster
WHERE ApiCode IN ('FORM_SAVE_WITH_PROJECT', 'FORM_SAVE_WITH_PROJECT_AND_FILES', 'GET_PROJECT_RECORD')
ORDER BY TenantId, ApiCode;
```

## 5. Manual runtime walkthrough (no automated tests)

- Start the backend and gateway with the verification database connection.
- Open the Core form for a configured project tenant; enter Core and Remote fields and save once.
- Verify Core and project values appear in `FormRecords` and `ProjectRecordData` for the same tenant/record.
- Reload and confirm the Remote draft is restored from `GET_PROJECT_RECORD`.
- Try a rejected Remote field and confirm no partial database changes.
- Confirm attachments remain available and that failed submissions do not leave unexpected files.
- Verify the existing Core-only save flow still works.

## 6. Known remaining constraints

SQL transactions do not cover the local filesystem. A recovery/reconciliation process is still required for uncertain commits. The submission receipt does not hash uploaded file bytes, and prototype tenant identification is not production authentication. Do not describe the system as fully production-ready without addressing these constraints.
