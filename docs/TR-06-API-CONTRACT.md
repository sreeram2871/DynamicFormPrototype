# TR-06 — File upload API contract (Phase 03)

Status: implementation committed on the feature branch; runtime verification pending. Phase 02 source review completed; build, lint, unit, SQL and runtime baseline tests deferred at the user's request until final regression. No pass claims.

## Scope
Forward opaque file bytes through the existing tenant-aware proxy. The receiving business API consumes the stream incrementally, counts bytes and calculates SHA-256. No file parsing, persistence, download, conversion, or schema migration is required.

## Routes

| API code | Method | Gateway path | Business API path |
|---|---|---|---|
| FILE_UPLOAD | POST | /api/gateway/FILE_UPLOAD | /api/v1/files/upload |
| FILE_UPLOAD_RAW | POST | /api/gateway/FILE_UPLOAD_RAW | /api/v1/files/upload/raw |

Both require X-Tenant-Id as a positive integer. Existing ApiMaster lookup resolves active routes by tenant, code and method; approved origins still apply. Gateway-generated X-Correlation-ID is forwarded and returned. No new query parameters. This is prototype tenant identification, not authentication.

## Multipart contract
Content-Type: multipart/form-data with browser-generated boundary. Exactly one file section named file, with a nonempty filename; other sections are rejected in this initial contract. Preserve original Content-Type including boundary. Treat filename and declared part media type as untrusted metadata; never use filename as a filesystem path. Read section.Body incrementally using MultipartReader; avoid form model binding and validate final boundary and absence of additional sections before reporting success.

## Raw contract
Content-Type: application/octet-stream (parameters allowed if valid). Request body is the file bytes; filename is null. Do not interpret bytes as text. Both endpoints use the same stream service and cancellation token. No special handling based on extension or file signature.

## Success response
HTTP 200 application/json, e.g. (illustrative):
```json
{
  "success": true,
  "message": "File stream received successfully",
  "tenantId": 2,
  "fileName": "Employees.xlsx",
  "contentType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "fileSizeBytes": 24576,
  "sha256": "<64 hexadecimal characters>",
  "correlationId": "<trace identifier>"
}
```
fileName and contentType are nullable metadata. SHA-256 uses uppercase hexadecimal. Hash only file bytes, not multipart framing. Compare against an independently computed client hash during tests; a server-generated hash alone does not establish integrity against the original.

## Stream service
Proposed IFileStreamService.ValidateAsync(Stream stream, CancellationToken cancellationToken) returning FileStreamResult (long FileSizeBytes, string Sha256). Caller owns the input stream. Use bounded working buffer, incremental SHA-256 and checked size enforcement; reject empty input. Do not seek, rewind, convert to base64 or buffer the entire upload. Respect cancellation.

## Policy
Proposed defaults accepted for implementation planning: max file 52,428,800 bytes (50 MiB); total request limit 53,477,376 bytes (51 MiB) to allow bounded multipart overhead; one file per request; upload timeout 120 seconds; existing non-upload timeout 30 seconds. Make policies configurable and align gateway and business server limits; enforce actual bytes even without Content-Length. No automatic replay of non-seekable uploads. No full-file gateway request buffering. Retain existing small JSON response buffering. Enforce total request limits even for chunked input. Review actual error propagation in Phase 09.

## Errors
Use existing Problem Details conventions: 400 invalid tenant, malformed multipart, missing/empty file, unexpected sections; 404 absent/inactive mapping; 413 configured size exceeded; 415 unsupported request encoding; 502 upstream connection failure or unapproved destination/redirect; 503 routing store unavailable; 504 upstream timeout. Client disconnect cancels processing; no success response. Production authorization, malware screening and durable storage are separate work.

## Acceptance and testing
- Direct receiver and gateway uploads of synthetic XLSX, CSV, arbitrary binary, both encodings.
- Original file length and independently computed SHA-256 match received file bytes.
- Real HTTP test proves backend starts consuming before client finishes sending; memory measured separately.
- Reject malformed/truncated multipart, multiple parts, empty/oversized inputs; test unknown length, cancellation, timeout and tenant mappings.
- Existing six gateway API codes and TR-01–TR-05 regressions remain unchanged.
- Final local build/lint/test/SQL/runtime results must be recorded before master merge. No merge without explicit approval.


## TR-06 — File stream forwarding
The feature branch adds POST FILE_UPLOAD and FILE_UPLOAD_RAW routes via the existing tenant-specific ApiMaster lookup. The proxy forwards the original request stream and Content-Type (including boundary), with a known Content-Length when supplied; no file-format-specific parsing. The business API reads either one multipart file section or the raw octet-stream using the same incremental SHA-256 and byte-count service. Default limits: 50 MiB individual file, 51 MiB request, 120-second upload timeout; regular API timeout stays 30 seconds. Uploads do not persist files or form data. Tenant identification is not authentication. See [final regression](TR-06-FINAL-REGRESSION.md) for setup, test evidence and release gate. Source implementation is committed; builds and runtime tests are pending. No merge without explicit approval.
