# Dynamic Form Prototype — Current architecture

Baseline: `e1cb61a` (TR-07 merged). This guide describes the implemented prototype, not a proposed redesign. The BRD includes a current-scope addendum; earlier requirements and END_TO_END_FLOW.md retain historical context. Use this guide and current source for implementation details.

## System overview
```mermaid
flowchart LR
 R[React / TypeScript / Vite] --> G[ASP.NET Core API Gateway]
 G --> M[(API Master)]
 G --> A[ASP.NET Core Business API]
 A --> J[Trusted form-config.json]
 A --> D[(SQL Server business tables)]
```
React uses API codes at /api/gateway/{code}, not target server URLs. Gateway reads active mapping by tenant/code/method, validates target, proxies request. Business API resolves tenant, validates metadata and submitted values and persists through EF Core. Gateway and business context are separate; local configuration uses SQL Server. Tenant identification is not authentication/authorization.

## Source map
- [Gateway](docs/api/DynamicForm.Gateway): startup, routing, forwarding, routing context.
- [Business API startup](docs/api/DynamicForm.Api/README.md), [controllers](docs/api/DynamicForm.Api/Controllers/README.md), [middleware](docs/api/DynamicForm.Api/Middleware/README.md), [mapping](docs/api/DynamicForm.Api/Mapping/README.md), [DTOs](docs/api/DynamicForm.Api/Dtos/README.md), [models](docs/api/DynamicForm.Api/Models/README.md), [data](docs/api/DynamicForm.Api/Data/README.md), [migrations](docs/api/DynamicForm.Api/Data/Migrations/README.md).
- [Frontend types](docs/web/src/types/README.md), [API client](docs/web/src/api/formApi.ts.md), [App](docs/web/src/App.tsx.md), [components](docs/web/src/components), [draft hook](docs/web/src/hooks/useComponentDraft.ts.md), [utilities](docs/web/src).
- [Database scripts](docs/database), [utility tests](docs/web/tests), [regression plan](docs/FINAL_REGRESSION.md).

## Gateway sequence
```mermaid
sequenceDiagram
 participant UI as React
 participant GW as Gateway
 participant AM as API Master
 participant API as Business API
 participant DB as SQL Server
 UI->>GW: method + code + tenant header + query/body
 GW->>AM: active tenant/code/method lookup
 AM-->>GW: target mapping
 GW->>GW: validate origin and bind allowed parameters
 GW->>API: forward with tenant and correlation headers
 API->>DB: tenant-scoped reads or validated save
 DB-->>API: results
 API-->>GW: HTTP status and body
 GW-->>UI: status, content type, body, correlation
```
Gateway assigns correlation ID and no-store. Validates positive tenant and code format, returns 404 missing mapping, 503 routing store failure, 400 invalid parameter, 502 unapproved destination/upstream failure/redirect, 504 timeout. Proxy does not redirect browser; it performs a server-to-server HTTP request. Business API is still hit once per forwarded request, in addition to gateway processing and routing lookup. No claim of eliminated network hop.

| Code | Method | Business target in existing seed |
|---|---|---|
| GET_FORM_CONFIG | GET | /api/v1/form-configurations |
| GET_CATEGORIES | GET | /api/v1/categories |
| GET_DEPENDENT_OPTIONS | GET | /api/v1/categories/{parentCategoryId}/dependent-options |
| GET_CONDITIONAL_FIELDS | GET | /api/v1/conditional-field-rules |
| GET_FORM_RECORD | GET | /api/v1/form-records/current |
| FORM_SAVE | PUT | /api/v1/form-records/current |
| FILE_UPLOAD | POST | /api/v1/files/upload |
| FILE_UPLOAD_RAW | POST | /api/v1/files/upload/raw |
| FORM_SAVE_WITH_FILES | PUT | /api/v1/form-records/current/with-files |
| FILE_VIEW | GET | /api/v1/attachments/view |
| FILE_DOWNLOAD | GET | /api/v1/attachments/download |

## Frontend flow
main.tsx mounts App in StrictMode. App loads raw config and record concurrently, resolves metadata using explicit registry, loads independent dropdowns then dependent options, restores values/grids, and resolves conditional fields in dynamic mode. Static mode is default; query static=false enables conditional fields. On change, affected API descendants clear and reload; request IDs suppress stale results. Conditional rules follow configured controlling-field order. Frontend options normalize numeric IDs to strings; backend category lookup uses canonical name for rule evaluation.

Grid editors use a separate native dialog, scoped draft, generation checks and shared validation. Add/edit/delete update local state only; Cancel/Escape discard draft. Grid rows use stable IDs, configured child values and order. Display labels are resolved without changing identifiers.

## Save sequence
App validates fields and grids, checks loading/error guards, builds payload, calls FORM_SAVE_WITH_FILES with static flag (see TR-07 below). RecordController validates student status, active tenant category and child ownership, loads or adds record, resolves applicable dynamic definitions in nonstatic mode using iterative eligibility traversal, checks required overrides/options/fields, then validates component/grid metadata and values in both modes. ApplyTo → ComponentPersistence.Apply → GridPersistence.Apply → one SaveChangesAsync → response DTO (200 existing or 201 new). UI restores saved state. Hidden dynamic values retained; submitted grids replace their row collection, omitted grids preserved subject to effective required checks. JSON merge retains omitted keys for unchanged component definition.

## Storage
Business tables: FormRecords (unique tenant), Categories, CategoryDependentOptions, DynamicFieldDefinitions, DynamicFieldDependencies, DynamicFieldValues, FormComponentValues and FormAttachments. Composite tenant keys protect category/option and grid ownership relationships; dynamic value FKs are single-column with separate tenant column. FormComponentValues uses InstanceKey, optional GridKey, DisplayOrder and ValuesJson (ISJSON constraint); standalone GridKey null. API Master is separate routing model, created by seed script. See context and migration guides for exact keys and history.

## Startup and local verification
Business API default HTTP 5196; gateway 5296; React 5173. Business API startup applies pending migrations, so use isolated verification database. Existing seeds are insert-if-absent, not repair scripts. Confirm intended database and mappings before executing. No new seeds/migrations are required by refactoring. From root:
```powershell
dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj
dotnet build api/DynamicForm.Gateway/DynamicForm.Gateway.csproj
cd web
npm ci
npm run build
npm run lint
node --test tests/*.test.mjs
```
Use compatible installed tools and locked frontend dependencies; EF package declarations float within 10.*. See regression plan for runtime scenarios.

## Known limitations
Prototype tenant selection is not authentication. Existing Max+1 record ID allocation may race. Conditional GET paging lacks a progress guard; configured options have a 1000-page cap. GET record treats all 404s as absence. Frontend conditional traversal is single pass versus backend iterative traversal. Startup migrations and configuration must be managed carefully.

## File streaming (TR-06)
The existing gateway supports POST FILE_UPLOAD and FILE_UPLOAD_RAW, configured in ApiMaster per tenant/code/method. It forwards request streams, original content type and known content length without parsing file formats. The business API consumes one multipart file section or raw octet-stream, calculates SHA-256 and byte count incrementally, and returns validation JSON without storing files or modifying form records. Defaults: 50 MiB file, 51 MiB request, 120-second upload timeout (regular requests 30 seconds). The original TR-06 header modal is historical; the current main form uses TR-07 deferred attachment selection. See the BRD and END_TO_END_FLOW.md for the full behavior and the existing regression plan for tests. Runtime verification is recorded separately; tenant identification is not authentication.


## Combined form and attachment integration (TR-07)
The top-right + Upload File opens a native selection modal. Add to form is disabled until valid nonempty selection within limits; selection is local, not an upload. The compact collapsible attachment list shows type icons, sizes, Saved/Pending save/Replacement, count and View/Download/Change/Remove. Only PDF, JPEG, PNG and TXT with supported MIME types are preview candidates; binary signatures are checked for PDF/images. Unsupported View is disabled; failed preview shows an error rather than downloading. Download remains explicit. Changes persist only on successful main Save; reload discards unsaved changes.

The main UI sends PUT /api/gateway/FORM_SAVE_WITH_FILES?static=true (or false), even with no attachments. Multipart sections must be ordered: payload (existing SaveRecordDto JSON), attachmentChanges (JSON with add, replace, remove), then files[clientId] for each added/replacement file. Existing files are not retransmitted. Browser generates the boundary. GET_FORM_RECORD returns attachment metadata (id, fileName, fileSizeBytes, contentType), never physical paths. FORM_SAVE JSON remains supported and preserves attachments.

RecordController.PutWithFiles disables form binding, calls MultipartRecordReader.ReadAsync, validates the deserialized DTO and opens a serializable SQL transaction before SaveCoreAsync. Shared form validation/mapping and AttachmentSubmission.Apply check tenant-owned attachment IDs and final count; new files are promoted before SaveChangesAsync. After SQL commit, Complete deletes obsolete files. Disposal cleans new files on known pre-commit failure; uncertain commit preserves files and logs reconciliation. The existing JSON Put uses SaveCoreAsync without attachment changes. Retrieval checks tenant and ID in AttachmentController, opens the file and returns a stream; gateway StreamFile uses ResponseHeadersRead and forwards content headers.

LocalFileStorageService stages bytes under DummyUploads/.staging, using a pooled 64 KiB buffer, counting and hashing SHA-256 while writing. It sanitizes names, checks path containment and reparse points, classifies preview MIME, and promotes files to Tenant_<tenant>/Record_<record>/<generated-id> with a safe extension (.bin for other formats). Root is FileStorage:RootPath relative to API content root unless absolute. DummyUploads is runtime-generated and Git-ignored; not a source folder. FormAttachments stores metadata, not bytes.

TR-07 defaults: 50 MiB per file, five attachments per record, 252 MiB combined request, 512 KiB per JSON metadata section, 300 seconds gateway combined-upload and retrieval timeout. The gateway combined limits are configurable under FileStorage; business size limits are constants. TR-06 limits remain separate.

Tenant headers are filtering/routing, not authentication. No malware scanning, durable idempotency or automatic orphan reconciliation is implemented. Database and filesystem are not a distributed atomic transaction; uncertain commit outcomes require reconciliation. Browser preview/download buffers a Blob even though the gateway streams the response. Browser PDF support varies.

## TR-08 — Micro-frontend prototype (feature branch)
The core Webpack build supports optional runtime project extensions at `/?extensions=1&demoTenant=2` (add `&static=false` for dynamic mode). Normal URLs and Vite retain the existing workflow. The development-only project endpoint reads active tenant metadata via GET_PROJECT_CONFIG, using the existing tenant header. Tenant selection is a simulation, not authentication. The remote JavaScript is trusted and public on the local development servers; no cross-tenant asset authorization is implemented. Use synthetic data and an isolated database only.

The runtime loader validates the configured entry URL, caches scripts/containers/modules, initializes the Webpack default share scope and resolves exports. Project components and pages are selected by metadata. Configured onChange methods receive a frozen snapshot of core and synthetic draft values; only discountAmount and netAmount may be returned as draft updates. A revision guard ignores stale calculation results. Configured beforeSave methods run after existing validation and before the unchanged multipart save call. The extra client rule is not server-enforced. Discount and approval are illustrative, not persisted. Project navigation is within the extension panel; switching the test tenant reloads the page and discards unsaved state. A form-instance CustomEvent bus emits change/save/calculation/approval events; subscribers are cleaned up. Advanced production monitoring and performance work are deferred.
