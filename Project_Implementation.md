# Dynamic Form Prototype — Project implementation

Implementation baseline: master `e1cb61a`, merged TR-01 through TR-07. This guide is a source map for developers; merge status is not test certification.

## Technology and structure
.NET 10 ASP.NET Core controller-based business API, Minimal API gateway, EF Core 10 SQL Server; React, TypeScript, Vite, Fetch API and hooks. Frontend build uses tsc and Vite, lint uses Oxlint.
```text
api/
  DynamicForm.Api/
    Controllers/  Models/  Dtos/
    Data/Migrations/  Mapping/  Middleware/
    Config/  Filters/  Services/
  DynamicForm.Gateway/
    Data/  Services/  Program.cs
web/
  src/  tests/
database/
tests/
  DynamicForm.Api.Tests/
  StreamingProbe/
docs/
```

## Implementation ownership
| Source | Responsibility |
|---|---|
| web/src/App.tsx | Form initialization, state/refs, stale request guards, conditional visibility, save and modal coordination |
| web/src/api/formApi.ts | Shared tenant-aware transport, API code calls and errors |
| web/src/dynamicOptions.ts | Affected descendants, bindings, options resolution |
| web/src/componentMetadata.ts | Metadata validation and component expansion |
| web/src/formValidation.ts / formValues.ts | Required validation, mapping errors, values and save payload |
| web/src/components/DynamicForm.tsx | Render form and manage grid editor |
| web/src/components/ComponentPopup.tsx | Isolated address draft dialog |
| web/src/components/DynamicGrid.tsx | Collection display and local row actions |
| web/src/components/FileUploadDemo.tsx | Historical standalone TR-06 UI (retained source) |
| web/src/components/AttachmentPanel.tsx | Current attachment UI and draft lifecycle |
| web/src/types/attachment.ts | Attachment operations, limits and display helpers |
| api/DynamicForm.Api/Services/MultipartRecordReader.cs | Ordered multipart parsing and staging |
| api/DynamicForm.Api/Services/AttachmentSubmission.cs | Attachment operations and compensation |
| api/DynamicForm.Api/Services/LocalFileStorageService.cs | Local disk storage and integrity |
| api/DynamicForm.Api/Controllers/AttachmentController.cs | Tenant-scoped retrieval |
| api/DynamicForm.Gateway/Program.cs | Route entry, routing validation, upload policy |
| api/DynamicForm.Gateway/Services/ApiRoutingService.cs | Active route resolution, target construction |
| api/DynamicForm.Gateway/Services/ApiProxyService.cs | Stream forwarding, timeout and response relay |
| api/DynamicForm.Api/Controllers/ConfigController.cs | Form configuration and conditional rules |
| api/DynamicForm.Api/Controllers/CategoriesController.cs | Categories and dependent options |
| api/DynamicForm.Api/Controllers/RecordController.cs | Current record and save |
| api/DynamicForm.Api/Controllers/FileUploadController.cs | Multipart/raw validation and response |
| api/DynamicForm.Api/Services/FileStreamService.cs | Pooled incremental stream consumption, byte count, SHA-256 |
| api/DynamicForm.Api/Mapping/ | DTO mapping, component/grid validation and persistence |
| api/DynamicForm.Api/Data/AppDbContext.cs | Business entity relationships and constraints |

## End-to-end execution
1. Start applications; business API applies pending migrations. Gateway uses existing seeded ApiMaster.
2. App loads configuration and current record concurrently, expands metadata, loads independent then dependent options, restores grids and resolves dynamic fields if static=false.
3. Controlling changes reset affected child values, reload options and resolve visibility; request IDs suppress stale responses.
4. Add/Edit address uses isolated draft; valid popup save updates only local state. Main Save validates fields and grids, creates payload and forwards through FORM_SAVE_WITH_FILES.
5. RecordController independently validates tenant and metadata rules, maps and applies changes, commits once and returns current record; React restores values.
6. The main UI sends PUT /api/gateway/FORM_SAVE_WITH_FILES?static=true (or false), even with no attachments. Multipart sections must be ordered: payload (existing SaveRecordDto JSON), attachmentChanges (JSON with add, replace, remove), then files[clientId] for each added/replacement file. Existing files are not retransmitted. Browser generates the boundary. GET_FORM_RECORD returns attachment metadata (id, fileName, fileSizeBytes, contentType), never physical paths. FORM_SAVE JSON remains supported and preserves attachments.
7. RecordController.PutWithFiles disables form binding, calls MultipartRecordReader.ReadAsync, validates the deserialized DTO and opens a serializable SQL transaction before SaveCoreAsync. Shared form validation/mapping and AttachmentSubmission.Apply check tenant-owned attachment IDs and final count; new files are promoted before SaveChangesAsync. After SQL commit, Complete deletes obsolete files. Disposal cleans new files on known pre-commit failure; uncertain commit preserves files and logs reconciliation. The existing JSON Put uses SaveCoreAsync without attachment changes. Retrieval checks tenant and ID in AttachmentController, opens the file and returns a stream; gateway StreamFile uses ResponseHeadersRead and forwards content headers.

## Maintenance conventions
Preserve public contracts, async cancellation, scoped tenant ownership and stable identifiers. Use focused service interfaces, type-only imports, controlled inputs and existing error conventions. Avoid unrelated refactors, new dependencies or new architecture without approval. See [CLAUDE.md](CLAUDE.md).

## Verification
Frontend utility test files including attachment.test.mjs, stream service unit tests, live HTTP tests and the test-only StreamingProbe support regression. Test against an isolated seeded database. See [Setup.md](Setup.md) and [docs/FINAL_REGRESSION.md](docs/FINAL_REGRESSION.md). Do not claim full regression passed without actual evidence.
