# TR-06 final regression — all checks pending

Run on the feature branch, not master. Use a disposable SQL Server verification database and synthetic files. Do not change shared routes. Record commit, SDK, Node versions, connection settings (redact credentials), test ID, expected/actual, status and evidence. Restore any temporary mappings and settings. No merge until every required check passes and user explicitly approves.

## Setup
git fetch origin; git switch feature/tr-06-file-streaming; git pull --ff-only
dotnet --list-sdks (requires .NET 10); node --version; npm --version.
Set both API and gateway ConnectionStrings:DefaultConnection to the same verification database (environment variable ConnectionStrings__DefaultConnection). Start business API once to apply migrations, then execute database/Seed-ApiMaster.sql twice in that DB. Run database/Verify-TR06.sql; no duplicate rows; no missing active mappings unless intentionally disabled. Existing inactive/custom rows are not overwritten.
Start business API on 5196, gateway 5296, web 5173 using existing launch profiles.
Build both projects; run npm ci, npm run build, npm run lint and node --experimental-strip-types --test tests/*.test.mjs in web.
Run stream unit tests independently: dotnet test tests/DynamicForm.Api.Tests --filter FullyQualifiedName~FileStreamServiceTests
For live HTTP tests, set TR06_GATEWAY_URL=http://localhost:5296, TR06_BUSINESS_URL=http://localhost:5196, TR06_TENANT=2, then dotnet test tests/DynamicForm.Api.Tests --filter FullyQualifiedName~FileUploadHttpTests. The live tests intentionally fail if the environment is not configured. They are not ordinary offline unit tests.

## Files and commands
Create Employees.xlsx in Excel with synthetic data; create Employees.csv, Unicode.csv (UTF-8, mixed line endings), empty.csv, sample.bin, valid PDF and ZIP. Use PowerShell Get-FileHash -Algorithm SHA256 and (Get-Item path).Length. Create exact-limit and over-limit files using a FileStream SetLength (52,428,800 and 52,428,801 bytes).
Multipart: curl.exe -i -H "X-Tenant-Id: 2" -F "file=@Employees.xlsx" http://localhost:5296/api/gateway/FILE_UPLOAD
Raw: curl.exe -i -H "X-Tenant-Id: 2" -H "Content-Type: application/octet-stream" --data-binary "@Employees.csv" http://localhost:5296/api/gateway/FILE_UPLOAD_RAW
Direct: use http://localhost:5196/api/v1/files/upload or /upload/raw with matching encoding.
All successful responses: 200, success true, original byte count and independently computed hash match, correct tenant, matching correlation header/body. Multipart filename preserved, raw filename null. No file writes or business DB modifications.

## TR-06 matrix
| ID | Action | Expected |
|---|---|---|
| TC-FILE-01 | Direct XLSX multipart | 200 and exact hash |
| TC-FILE-02 | Direct CSV multipart | 200 and exact hash |
| TC-FILE-03 | Gateway XLSX multipart | 200 and exact hash |
| TC-FILE-04 | Gateway CSV multipart | 200 and exact hash |
| TC-FILE-05 | Gateway XLSX raw | 200 and exact hash |
| TC-FILE-06 | Gateway CSV raw | 200 and exact hash |
| TC-FILE-07 | PDF via multipart | 200 opaque bytes |
| TC-FILE-08 | ZIP via raw | 200 opaque bytes |
| TC-FILE-09 | Repeat identical file | Same hash, separate correlation IDs |
| TC-FILE-10 | React demo both modes | Result and size match, existing form not submitted |
| TC-FILE-11 | Compare XLSX SHA-256 locally | Exact match |
| TC-FILE-12 | Compare CSV SHA-256 locally | Exact match |
| TC-FILE-13 | Compare file byte count | Exact match |
| TC-FILE-14 | Unicode CSV | Exact byte/hash match |
| TC-FILE-15 | Mixed CRLF/LF CSV | Exact byte/hash match |
| TC-FILE-16 | Filename with spaces | Metadata preserved |
| TC-FILE-17 | Quoted multipart boundary | 200 |
| TC-FILE-18 | Truncated multipart final boundary | No 2xx |
| TC-FILE-19 | Missing file or wrong section name | 400 |
| TC-FILE-20 | Empty file both modes | 400 |
| TC-FILE-21 | Above 50 MiB individual file | 413 |
| TC-FILE-22 | Malformed/missing boundary | 400 |
| TC-FILE-23 | Unsupported media type | 415 |
| TC-FILE-24 | Stop upstream during upload | No 2xx; controlled failure or disconnected transport |
| TC-FILE-25 | Controlled slow upstream | 504 if connected |
| TC-FILE-26 | Cancel React/curl upload | No success; upstream cancellation |
| TC-FILE-27 | Missing tenant header | 400 |
| TC-FILE-28 | Lowercase/invalid API code | 400 |
| TC-FILE-29 | Unknown uppercase code | 404 |
| TC-FILE-30 | Tenant 1 configured upload | 200 correct tenant |
| TC-FILE-31 | Tenant 2 configured upload | 200 correct tenant |
| TC-FILE-32 | Unconfigured tenant 999 | 404 |
| TC-FILE-33 | Disable upload mapping in test DB | 404; restore row |
| TC-FILE-34 | Change route to approved fixture | Fixture receives stream; restore |
| TC-FILE-35 | Unapproved target origin | 502; restore |
| TC-FILE-36 | GET instead of POST | 404 |
| TC-FILE-37 | Correlation ID across layers | Header/body/log correlation match |
| TC-FILE-38 | 1 MiB file | 200 |
| TC-FILE-39 | 10 MiB file | 200 |
| TC-FILE-40 | 25 MiB file | 200 |
| TC-FILE-41 | Exactly 50 MiB | 200 |
| TC-FILE-42 | 51 MiB+ total request | 413 or server transport rejection; no success |
| TC-FILE-43 | Five simultaneous uploads | Independent hashes/results |
| TC-FILE-44 | Ten simultaneous uploads | Independent hashes/results |
| TC-FILE-45 | Throttled upload within timeout | 200 |
| TC-FILE-46 | Chunked input without Content-Length | 200 and exact hash |
| TC-FILE-47 | Measure gateway heap/working set | No full-file proportional buffering pattern |
| TC-FILE-48 | After failed upload | Next valid request succeeds; resources settle |
| TC-FILE-49 | Real HTTP incremental forwarding | FIRST_BYTES before client finishes sending |
| TC-FILE-50 | Non-seekable stream tests | All pass |
| TC-FILE-51 | Multiple file or extra form sections | 400 |
| TC-FILE-52 | Filename with path separators | No filesystem writes |
| TC-FILE-53 | Unexpected upstream redirect | 502, no redirect followed |
| TC-FILE-54 | Routing DB unavailable | 503 |
| TC-FILE-55 | Unknown query parameter on upload | 400 |
| TC-FILE-56 | Change max file/request settings together and restart | New boundary enforced |
| TC-FILE-57 | Two tenants route to different approved targets | Correct destination per tenant |
| TC-FILE-58 | Compare DB state before/after uploads | No business record/component/value changes |
| TC-FILE-59 | Content-Length above request limit | 413 |
| TC-FILE-60 | Chunked oversized request | 413 or connection rejection; never success |

## Streaming probe
Start fixture: dotnet run --project tests/StreamingProbe --urls http://localhost:5396. Add its origin to Gateway:AllowedOrigins and restart gateway. In isolated DB temporarily change tenant 2 FILE_UPLOAD_RAW target to http://localhost:5396/probe; save original mapping first. Upload 5 MiB using curl.exe --limit-rate 256k -H "X-Tenant-Id: 2" -H "Content-Type: application/octet-stream" --data-binary "@FiveMiB.bin" http://localhost:5296/api/gateway/FILE_UPLOAD_RAW. Observe FIRST_BYTES while curl is still uploading and EOF afterward; compare hash. Repeat with target /timeout (use shorter configured timeout for test), /redirect, and stop fixture for unavailable case. Restore mapping and allowed origin even if a test fails. Probe is a test-only endpoint, not production. Measure gateway process using dotnet-counters monitor --process-id PID --counters System.Runtime and compare 1/10/25/50 MiB single and concurrent uploads. Record actual values; no invented threshold. For chunked test use curl.exe --http1.1 -H "Transfer-Encoding: chunked" -H "Content-Length:" with raw file and confirm request framing using local network diagnostics. Use --limit-rate and Ctrl+C for cancellation.

## TR-01 through TR-05 regression
### TR-01
Load default form and config; confirm only gateway URLs in Network; load independent category options; change Finance/Operations and reset dependent selection; verify new options match parent; rapidly switch parents and ignore stale responses; test priority Low/Medium/High; student Yes/No; designation Architect/Developer/Other; verify conditional fields match SQL; static mode suppresses dynamic fields; metadata-only extra parent fixture; missing/invalid binding; API failure blocks save; restore fixtures.

### TR-02
Save blank Name; verify red alert/field error/focus and no PUT; clear mandatory priority/student status where possible; required grid empty; mandatory address popup fields; designation Architect/Other organizationType required and Developer optional per tenant fixture; hidden fields not validated; whitespace and invalid choice; correct values clear errors; backend rejects invalid direct payload; failed save preserves input.

### TR-03
Verify address metadata rendering; open Add popup; required fields Address Type, Address Line 1, Country, State, City, Postal Code; optional Line 2; Cancel/Escape discards draft; save valid draft creates local row only; reopen edit; view read-only details; multiple instances independent with optional standalone metadata fixture; invalid component metadata fails safely; restore config.

### TR-04
Add two distinct addresses; edit first, view second; cancel delete then confirm delete; stable row identifiers/order; no SQL writes before main Save; save then refresh; exact values restored; repeat save no duplicates; delete then save/reload; required min one row; 100-row maximum and duplicate IDs via fixture/direct payload; grid isolation; invalid column values rejected.

### TR-05
New record 201 and existing 200; save static then dynamic; refresh persisted base fields, dynamic fields and grid/component values; static save preserves prior dynamic values; hidden dynamic values retained; optional omitted grid preserves existing; submitted grid replaces rows; invalid save leaves previous record unchanged; two tenant configs via VITE_TENANT_ID and restart frontend; independent records, options and grid rows; cross-tenant category/child IDs rejected; unknown tenant routing rejected; concurrent save guard; legacy direct routes remain compatible.

## Existing gateway regression
Check six API codes GET_FORM_CONFIG, GET_CATEGORIES, GET_DEPENDENT_OPTIONS, GET_CONDITIONAL_FIELDS, GET_FORM_RECORD, FORM_SAVE; validate methods, status, response and query contracts. Test missing/invalid tenant, inactive mapping, invalid/unknown code, invalid path/query, forbidden origin, redirect, unavailable upstream, timeout, correlation and no-store. Use docs/FINAL_REGRESSION.md for detailed pre-existing checklist.

## SQL persistence evidence
SELECT Id,TenantId,Name,Category,CategoryId,CategoryDependentOptionId,StudentStatus,Priority FROM dbo.FormRecords ORDER BY TenantId;
SELECT TenantId,FormRecordId,DynamicFieldDefinitionId,Value FROM dbo.DynamicFieldValues ORDER BY TenantId,FormRecordId,DynamicFieldDefinitionId;
SELECT TenantId,FormRecordId,ComponentKey,GridKey,InstanceKey,DisplayOrder,ValuesJson FROM dbo.FormComponentValues ORDER BY TenantId,FormRecordId,GridKey,DisplayOrder;
SELECT TenantId,FormRecordId,GridKey,InstanceKey,COUNT(*) AS Cnt FROM dbo.FormComponentValues GROUP BY TenantId,FormRecordId,GridKey,InstanceKey HAVING COUNT(*)>1;
Expected duplicates zero. Capture snapshots before/after popup and uploads; no writes until main save; verify tenant IDs and stable row keys.

## Exit criteria
All applicable cases actually executed; record failures and fixes, rerun affected tests and full regression. No claims of pass from source review. No production authentication or malware validation is included. Upload service validates transport integrity, not Excel/CSV semantic validity. No merge without explicit approval.
