# TR-06 Phase 04 — Business API receiver

Implemented direct POST /api/v1/files/upload and /api/v1/files/upload/raw. Both use existing tenant and correlation middleware, structured Problem Details and a shared stream service. Multipart MVC form value providers are disabled only for the new controller; MultipartReader consumes the single file section and checks for additional sections. Raw input uses Request.Body. No file storage, parsing or database changes.

A minimal functional stream service is included now so dependency injection is complete; Phase 05 will review and harden that service and its test coverage. Initial fixed defaults are 50 MiB file and 51 MiB request; Phase 09 will introduce configurable aligned gateway and business limits and timeout/error propagation. ApiMaster mapping is Phase 06. Gateway and frontend unchanged.

Verification: source review only; compilation, direct upload, malformed multipart, truncation, limits, cancellation and hash comparisons remain pending final regression per approval. Do not merge to master without final test evidence and explicit approval.
