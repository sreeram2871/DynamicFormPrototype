# Dynamic Form Prototype — Design

Baseline: master merge `e1cb61a` (TR-01–TR-07). This guide explains the implemented design, not a new architecture proposal. See [BRD](Business%20Requirements%20Document%20Dynamic%20Form%20Prototype.md) for requirements and [END_TO_END_FLOW.md](END_TO_END_FLOW.md) for detailed sequences.

## Architecture
```mermaid
flowchart LR
 U[User] --> R[React / TypeScript]
 R --> G[ASP.NET Core Gateway]
 G --> M[(ApiMaster)]
 G --> B[Business API]
 B --> J[Form metadata JSON]
 B --> E[EF Core]
 E --> D[(SQL Server)]
 B --> S[FileStreamService]
 B --> L[LocalFileStorageService]
 L --> F[(DummyUploads)]
```

| Layer | Design responsibility |
|---|---|
| React | Metadata-driven field rendering, local drafts, dependent requests, validation, upload modal |
| Gateway | Tenant/code/method lookup, approved destination validation, forwarding, correlation |
| Business API | Domain validation, configuration, persistence, file stream validation |
| SQL Server | Tenant records, options, conditional rules, component values, API mappings |

The gateway is a reverse proxy: it makes an upstream HTTP request; it does not redirect the browser or eliminate the extra hop. Business and gateway DbContexts are separate.

## Design principles
- Prefer metadata over hardcoded field relationships. Use explicit supported renderers and validated metadata.
- Separate request transport from domain logic. Preserve versioned contracts and approved destination restrictions.
- Separate grid drafts from persisted form state. Main Save is the persistence boundary.
- Use focused interfaces for stream processing and caller-owned streams; no full-file buffering in the validation service.
- Reuse validation, mapping and persistence helpers; avoid new architecture layers without an approved requirement.

## UI design
Static mode is default; dynamic mode adds SQL-defined applicable fields. Reset affected dependent options immediately when a controlling value changes; stale responses must not overwrite latest selections. Requiredness follows effective rules. Required address grid supports Add/View/Edit/Delete and a separate native modal. Cancel/Escape discard drafts; IDs and ordering are preserved.

The top-right + Upload File opens a native selection modal. Add to form is disabled until valid nonempty selection within limits; selection is local, not an upload. The compact collapsible attachment list shows type icons, sizes, Saved/Pending save/Replacement, count and View/Download/Change/Remove. Only PDF, JPEG, PNG and TXT with supported MIME types are preview candidates; binary signatures are checked for PDF/images. Unsupported View is disabled; failed preview shows an error rather than downloading. Download remains explicit. Changes persist only on successful main Save; reload discards unsaved changes.

The independent TR-06 multipart and raw endpoints remain available to technical clients. They validate bytes and SHA-256 without persisting files. The historical FileUploadDemo component remains in source but is no longer the main form header. The current UI uses TR-07 AttachmentPanel and defers upload until main Save.

## Data and request design
One current record per tenant; dynamic values are rows rather than new record columns. Reusable components store JSON with stable instance keys and optional grid ownership. ApiMaster routes use active tenant/code/method and allowed origins. See [Database.md](Database.md) and [API.md](API.md).

The main UI sends PUT /api/gateway/FORM_SAVE_WITH_FILES?static=true (or false), even with no attachments. Multipart sections must be ordered: payload (existing SaveRecordDto JSON), attachmentChanges (JSON with add, replace, remove), then files[clientId] for each added/replacement file. Existing files are not retransmitted. Browser generates the boundary. GET_FORM_RECORD returns attachment metadata (id, fileName, fileSizeBytes, contentType), never physical paths. FORM_SAVE JSON remains supported and preserves attachments.

LocalFileStorageService stages bytes under DummyUploads/.staging, using a pooled 64 KiB buffer, counting and hashing SHA-256 while writing. It sanitizes names, checks path containment and reparse points, classifies preview MIME, and promotes files to Tenant_<tenant>/Record_<record>/<generated-id> with a safe extension (.bin for other formats). Root is FileStorage:RootPath relative to API content root unless absolute. DummyUploads is runtime-generated and Git-ignored; not a source folder. FormAttachments stores metadata, not bytes.

TR-07 defaults: 50 MiB per file, five attachments per record, 252 MiB combined request, 512 KiB per JSON metadata section, 300 seconds gateway combined-upload and retrieval timeout. The gateway combined limits are configurable under FileStorage; business size limits are constants. TR-06 limits remain separate.

## Boundaries and limitations
Tenant selection is not authentication. Production authorization, malware screening, semantic file import and cloud storage and deployment expansion are out of scope. Existing record ID allocation can race; client conditional traversal differs from backend traversal; conditional paging lacks a progress guard; getRecord treats all 404 responses as record absence. Runtime and performance verification must be based on tests, not diagrams. See [ARCHITECTURE.md](ARCHITECTURE.md).

Tenant headers are filtering/routing, not authentication. No malware scanning, durable idempotency or automatic orphan reconciliation is implemented. Database and filesystem are not a distributed atomic transaction; uncertain commit outcomes require reconciliation. Browser preview/download buffers a Blob even though the gateway streams the response. Browser PDF support varies.
