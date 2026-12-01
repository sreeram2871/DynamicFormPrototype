# Dynamic Form Prototype — Design

Baseline: master commit `cf21c1a` (TR-01–TR-06). This guide explains the implemented design, not a new architecture proposal. See [BRD](Business%20Requirements%20Document%20Dynamic%20Form%20Prototype.md) for requirements and [END_TO_END_FLOW.md](END_TO_END_FLOW.md) for detailed sequences.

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

The TR-06 action is **+ Upload File** at the top-right of the form header. It opens a single-file native modal, not a permanent bottom section. Disable the header during initialization, load errors, dependency loading, main Save, an address editor or an open upload modal. Disable modal Upload for missing, empty, oversized or active uploads. Valid upload is independent of unsaved or incomplete main form values. Successful upload closes the popup and shows a dismissible green notification for five seconds; failure remains in the modal with retry. Cancel/Escape aborts active uploads. Technical response details remain in developer tools, not notifications.

## Data and request design
One current record per tenant; dynamic values are rows rather than new record columns. Reusable components store JSON with stable instance keys and optional grid ownership. ApiMaster routes use active tenant/code/method and allowed origins. See [Database.md](Database.md) and [API.md](API.md).

File uploads use multipart or raw binary, incrementally read and hash bytes, and return a JSON result. File formats are not parsed; files and upload records are not persisted. Defaults: 50 MiB file, 51 MiB request, 120 s upload timeout, 30 s regular timeout. The frontend default must be aligned with backend configuration changes.

## Boundaries and limitations
Tenant selection is not authentication. Production authorization, malware screening, file storage/import and deployment expansion are out of scope. Existing record ID allocation can race; client conditional traversal differs from backend traversal; conditional paging lacks a progress guard; getRecord treats all 404 responses as record absence. Runtime and performance verification must be based on tests, not diagrams. See [ARCHITECTURE.md](ARCHITECTURE.md).
