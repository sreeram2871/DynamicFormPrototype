# TR-07 end-to-end regression (not yet executed)

Use a disposable SQL Server database, synthetic files and a dedicated tenant. Existing business rules must remain unchanged. Do not merge the feature branch until review. Tests below are acceptance criteria, not pass claims.

## 1. Checkout and startup

From repository root in PowerShell:

~~~powershell
git fetch origin
git switch feature/tr-07-form-file-integration
git pull --ff-only origin feature/tr-07-form-file-integration
dotnet --list-sdks
dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj
dotnet build api/DynamicForm.Gateway/DynamicForm.Gateway.csproj
cd web
npm ci
npm run build
npm run lint
node --experimental-strip-types --test tests/*.test.mjs
cd ..
dotnet test tests/DynamicForm.Api.Tests --filter 'FullyQualifiedName!~FileUploadHttpTests&FullyQualifiedName!~AttachmentHttpTests'
~~~

.NET 10 SDK and the repository-compatible Node version are required. Configure both applications to use the same disposable database (check appsettings and environment overrides). Start the business API in a separate terminal:

~~~powershell
dotnet run --project api/DynamicForm.Api --launch-profile http
~~~

Startup applies EF migrations. Run database/Seed-ApiMaster.sql against that same database after migration. If using a fresh database, apply existing category, dependent-option and conditional-rule seed scripts as appropriate to your test setup. Then start the gateway and frontend in separate terminals:

~~~powershell
dotnet run --project api/DynamicForm.Gateway --launch-profile http
~~~

~~~powershell
cd web
npm run dev
~~~

Business API http://localhost:5196; gateway http://localhost:5296; frontend http://localhost:5173. Frontend tenant defaults to 2; override VITE_TENANT_ID and restart Vite for another tenant. Do not use real personal documents.

## 2. SQL preflight

~~~sql
SELECT DB_NAME() AS CurrentDatabase;
SELECT MigrationId FROM dbo.__EFMigrationsHistory ORDER BY MigrationId;
SELECT OBJECT_ID('dbo.FormAttachments') AS AttachmentTableId;
SELECT TenantId, ApiCode, HttpMethod, TargetUrl, IsActive
FROM dbo.ApiMaster
WHERE ApiCode IN ('FORM_SAVE','FORM_SAVE_WITH_FILES','GET_FORM_RECORD','FILE_VIEW','FILE_DOWNLOAD','FILE_UPLOAD','FILE_UPLOAD_RAW')
ORDER BY TenantId, ApiCode;
~~~

Expected: migration 20261203160000_AddFormAttachments present, attachment table exists and routes are active for the test tenants.

## 3. Manual cases

| ID | Action | Expected |
|---|---|---|
| TR07-01 | Save valid form with no files | One successful save, no attachment created |
| TR07-02 | Select one PDF | Pending row shown; no upload request |
| TR07-03 | View pending PDF and PNG | Actual local preview; no GET |
| TR07-04 | Change pending file | Replacement only in draft |
| TR07-05 | Remove pending file | Excluded from save |
| TR07-06 | Select multiple files | All listed; max five |
| TR07-07 | Select empty file | Validation error |
| TR07-08 | Select file >50 MiB | Rejected |
| TR07-09 | Select file exactly 50 MiB | Accepted subject to total request limit |
| TR07-10 | Select sixth attachment | Rejected |
| TR07-11 | Clear mandatory form value, select file, Save | Validation blocks write |
| TR07-12 | Save valid form with two files | One multipart PUT to FORM_SAVE_WITH_FILES; no standalone POST |
| TR07-13 | Inspect request payload | payload, attachmentChanges, files[clientId] |
| TR07-14 | Inspect response | Form values and attachment metadata, no server paths |
| TR07-15 | Verify SQL and physical storage | Correct tenant/record relationship, byte count and SHA-256 |
| TR07-16 | Refresh browser | Saved rows restored without binary downloads |
| TR07-17 | View saved PDF/PNG/JPEG/TXT | GET FILE_VIEW and appropriate preview |
| TR07-18 | Download Word/Excel/ZIP | Correct bytes and original filename |
| TR07-19 | Add one more file and save | Existing files retained; only new file transmitted |
| TR07-20 | Change saved attachment and save | New content available; old file removed after commit |
| TR07-21 | Remove saved attachment and save | Metadata removed; old file cleaned up |
| TR07-22 | Remove saved attachment then refresh without save | Original attachment restored |
| TR07-23 | Replace saved file then refresh without save | Original attachment restored |
| TR07-24 | Save unchanged form twice | No duplicate attachment rows |
| TR07-25 | Upload two files with identical names | Distinct physical paths |
| TR07-26 | Double-click Save | No simultaneous frontend submissions |
| TR07-27 | Switch to another seeded tenant | No previous tenant attachments |
| TR07-28 | GET other tenant's attachment ID | 404 |
| TR07-29 | Submit remove/replace for other tenant ID | 400 and no persisted changes |
| TR07-30 | Duplicate/missing multipart file identifiers | 400 and staged files cleaned |
| TR07-31 | Send malformed JSON | 400 |
| TR07-32 | Send oversized combined request | 413 |
| TR07-33 | Stop business API, attempt save through gateway | Controlled failure; pending UI preserved |
| TR07-34 | Interrupt upload | No partial committed attachment; inspect staging |
| TR07-35 | Use unwritable isolated storage root | Save fails; existing record remains |
| TR07-36 | Induce confirmed database rollback in disposable environment | New files cleaned; prior files retained |
| TR07-37 | Simulate uncertain commit/timeout | Reload before retry; reconcile logs and disk |
| TR07-38 | Delete a synthetic saved file manually | View returns 404; other files unaffected |
| TR07-39 | Upload HTML renamed as PDF | Download only, no inline active HTML |
| TR07-40 | Try storage traversal in unit test | Rejected |
| TR07-41 | TR-01 category/category2/category3, priority, status, designation | Existing configured dependency behavior preserved |
| TR07-42 | TR-02 mandatory fields and required overrides | Red alerts and existing validation responses |
| TR07-43 | TR-03 reusable address component | Existing popup/validation/persistence preserved |
| TR07-44 | TR-04 dynamic grid add/edit/remove and reload | Existing rows and values preserved |
| TR07-45 | TR-05 tenant isolation and repeated saves | Correct tenant record; no duplicate rows |
| TR07-46 | Existing FORM_SAVE JSON endpoint in static/dynamic modes | Existing validation and persistence; attachments unchanged |
| TR07-47 | Existing TR-06 FILE_UPLOAD and FILE_UPLOAD_RAW | Original byte count/checksum behavior |
| TR07-48 | Existing gateway configured options and error responses | Routing and validation unchanged |
| TR07-49 | Simultaneous combined saves near attachment limit | Limit maintained; conflict/failure handled |
| TR07-50 | Refresh after failed replacement | Previously committed record/file remains |

Record each actual result and evidence (network status, SQL row counts, disk paths, screenshots) as Pass/Fail/Blocked.

## 4. SQL and disk verification

~~~sql
SELECT a.Id, a.TenantId, a.FormRecordId, r.Name,
       a.OriginalFileName, a.RelativePath, a.ContentType,
       a.FileSizeBytes, a.Sha256, a.CreatedAt
FROM dbo.FormAttachments a
JOIN dbo.FormRecords r ON r.TenantId=a.TenantId AND r.Id=a.FormRecordId
WHERE a.TenantId=2 ORDER BY a.Id;
SELECT TenantId, FormRecordId, COUNT(*) AS AttachmentCount
FROM dbo.FormAttachments GROUP BY TenantId, FormRecordId;
SELECT RelativePath, COUNT(*) AS DuplicateCount
FROM dbo.FormAttachments GROUP BY RelativePath HAVING COUNT(*)>1;
~~~

Expected: tenant-specific rows, count at most five, no duplicate storage paths. The default root is api/DynamicForm.Api/DummyUploads. Use the actual RelativePath to locate files.

~~~powershell
Get-ChildItem api/DynamicForm.Api/DummyUploads -Recurse -File
Get-FileHash -Algorithm SHA256 -LiteralPath '<actual stored file path>'
~~~

Compare hash and length with the SQL row. Do not delete files referenced by any tenant record. If a commit outcome is uncertain, stop writes, compare all database references with the storage directory and inspect logs before manually removing orphan files.

## 5. Automated live tests

Create and save a valid baseline form on a disposable tenant before running the live TR-07 test. Ensure a different tenant also has FILE_VIEW mappings and at least one attachment slot is free on the first tenant. These tests modify data; do not run against production.

~~~powershell
$env:TR07_GATEWAY_URL = 'http://localhost:5296'
$env:TR07_TENANT = '2'
$env:TR07_OTHER_TENANT = '1'
dotnet test tests/DynamicForm.Api.Tests --filter 'FullyQualifiedName~AttachmentHttpTests'
$env:TR06_GATEWAY_URL = 'http://localhost:5296'
$env:TR06_BUSINESS_URL = 'http://localhost:5196'
$env:TR06_TENANT = '2'
dotnet test tests/DynamicForm.Api.Tests --filter 'FullyQualifiedName~FileUploadHttpTests'
~~~

If a live test fails midway, inspect its synthetic test attachments and remove them through the UI before repeating. Do not remove unrelated attachments.

## 6. Known prototype limitations

Tenant header is routing/filtering, not authenticated identity. Do not expose this prototype to untrusted clients. No malware scanning, durable idempotency keys, or automatic orphan reconciliation. Disk and database are not a distributed atomic transaction. Gateway upload limit is configurable but business API limit remains 252 MiB; keep them aligned. Preview consumes a browser Blob; the server streams bytes. Browser PDF support varies. No test execution or pass claim was made when preparing this guide.
