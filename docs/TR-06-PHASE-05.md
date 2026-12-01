# TR-06 Phase 05 — Generic file stream validation

The existing service now rents a 64 KiB working buffer, clears and returns it in finally, validates readable input, and checks cancellation before and after each asynchronous read. The byte counter never exceeds the fixed 50 MiB limit; the final read is at most one byte beyond the limit to distinguish EOF at exactly the limit from oversized input. SHA-256 is calculated incrementally and returned as uppercase hexadecimal. The caller owns the input stream; no seek, rewind, disposal, text conversion, or storage occurs.

Added a dedicated net10.0 xUnit project under tests/DynamicForm.Api.Tests. Tests cover a known digest, Unicode and line endings, current position, short non-seekable reads, empty input, exact limit, oversized input, cancellation, read failures, invalid arguments and independent calls. Large test streams generate bytes on demand. These tests exercise the service, not the HTTP proxy, and do not require SQL Server.

Final regression command from repository root:
```powershell
dotnet test tests/DynamicForm.Api.Tests/DynamicForm.Api.Tests.csproj
```

Status: source implementation and test authoring completed; package restore, compilation and test execution deferred. No pass claims. The fixed limits will become configurable in Phase 09. ApiMaster configuration, HTTP integration, and gateway forwarding remain future phases. No changes to master.
