# Dynamic API Gateway (prototype)
React -> Gateway (5296) -> API Master (SQL Server) -> business API (5196).
No browser redirects. The gateway preserves GET/PUT/POST and other supported methods, request body, status and content type. API codes are stable; URL mappings are tenant-specific.

## Run locally
1. Start the existing business API using dotnet run --project api/DynamicForm.Api (applies its existing migrations).
2. Run database/Seed-ApiMaster.sql against DynamicFormPrototype in SSMS. This idempotent script owns the gateway table schema for this prototype; no EF migration is applied for the gateway.
3. Run dotnet run --project api/DynamicForm.Gateway.
4. In web, npm ci and npm run dev. Optional VITE_GATEWAY_URL and VITE_TENANT_ID (default 2).
5. GET http://localhost:5296/api/gateway/GET_CATEGORIES?page=1&limit=100 with X-Tenant-Id: 2.
6. Save the existing UI form including its required grid values and verify PUT /api/gateway/FORM_SAVE_WITH_FILES?static=true.
7. Change a tenant mapping to a deployed compatible API version on an explicitly allowed origin. No frontend rebuild is required.

## Verification checklist
- GET config, categories, dependent options, conditional rules, current record; PUT save.
- Unknown/inactive codes return 404; missing tenant and invalid parameters return 400.
- Unapproved destinations and upstream redirects return 502; upstream timeout returns 504.
- Verify tenant mapping isolation, existing TR-01 through TR-05, grid/component round trips and business validation errors.
- Browser network requests should target gateway only. CORS preflights may also appear.
- Run npm run build and node --experimental-strip-types --test tests/*.test.mjs from web with compatible Node.

## Limits
Prototype trusts X-Tenant-Id, like existing API; not production authentication. Restrict gateway and business API network access; authenticate and authorize tenant identity before production. Configure exact trusted origins and compatible API contracts. Only approved request headers and content type/status/body forwarded; business responses must not expose private URLs. Gateway streams request bodies and buffers JSON responses; no automatic retry. SQL script is used instead of an unverified EF migration. No live v2 endpoint is supplied. Legacy option metadata supports only known categories endpoints.

## File streaming (TR-06)
The existing gateway supports POST FILE_UPLOAD and FILE_UPLOAD_RAW, configured in ApiMaster per tenant/code/method. It forwards request streams, original content type and known content length without parsing file formats. The business API consumes one multipart file section or raw octet-stream, calculates SHA-256 and byte count incrementally, and returns validation JSON without storing files or modifying form records. Defaults: 50 MiB file, 51 MiB request, 120-second upload timeout (regular requests 30 seconds). The original TR-06 header modal is historical; the current main form uses TR-07 deferred attachment selection. See the root BRD and END_TO_END_FLOW.md for the full behavior and the existing regression plan for tests. Runtime verification is recorded separately; tenant identification is not authentication.


## Combined form and attachment integration (TR-07)
The top-right + Upload File opens a native selection modal. Add to form is disabled until valid nonempty selection within limits; selection is local, not an upload. The compact collapsible attachment list shows type icons, sizes, Saved/Pending save/Replacement, count and View/Download/Change/Remove. Only PDF, JPEG, PNG and TXT with supported MIME types are preview candidates; binary signatures are checked for PDF/images. Unsupported View is disabled; failed preview shows an error rather than downloading. Download remains explicit. Changes persist only on successful main Save; reload discards unsaved changes.

The main UI sends PUT /api/gateway/FORM_SAVE_WITH_FILES?static=true (or false), even with no attachments. Multipart sections must be ordered: payload (existing SaveRecordDto JSON), attachmentChanges (JSON with add, replace, remove), then files[clientId] for each added/replacement file. Existing files are not retransmitted. Browser generates the boundary. GET_FORM_RECORD returns attachment metadata (id, fileName, fileSizeBytes, contentType), never physical paths. FORM_SAVE JSON remains supported and preserves attachments.

RecordController.PutWithFiles disables form binding, calls MultipartRecordReader.ReadAsync, validates the deserialized DTO and opens a serializable SQL transaction before SaveCoreAsync. Shared form validation/mapping and AttachmentSubmission.Apply check tenant-owned attachment IDs and final count; new files are promoted before SaveChangesAsync. After SQL commit, Complete deletes obsolete files. Disposal cleans new files on known pre-commit failure; uncertain commit preserves files and logs reconciliation. The existing JSON Put uses SaveCoreAsync without attachment changes. Retrieval checks tenant and ID in AttachmentController, opens the file and returns a stream; gateway StreamFile uses ResponseHeadersRead and forwards content headers.

LocalFileStorageService stages bytes under DummyUploads/.staging, using a pooled 64 KiB buffer, counting and hashing SHA-256 while writing. It sanitizes names, checks path containment and reparse points, classifies preview MIME, and promotes files to Tenant_<tenant>/Record_<record>/<generated-id> with a safe extension (.bin for other formats). Root is FileStorage:RootPath relative to API content root unless absolute. DummyUploads is runtime-generated and Git-ignored; not a source folder. FormAttachments stores metadata, not bytes.

TR-07 defaults: 50 MiB per file, five attachments per record, 252 MiB combined request, 512 KiB per JSON metadata section, 300 seconds gateway combined-upload and retrieval timeout. The gateway combined limits are configurable under FileStorage; business size limits are constants. TR-06 limits remain separate.

Tenant headers are filtering/routing, not authentication. No malware scanning, durable idempotency or automatic orphan reconciliation is implemented. Database and filesystem are not a distributed atomic transaction; uncertain commit outcomes require reconciliation. Browser preview/download buffers a Blob even though the gateway streams the response. Browser PDF support varies.
