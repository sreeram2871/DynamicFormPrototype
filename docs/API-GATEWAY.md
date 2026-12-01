# Dynamic API Gateway (prototype)
React -> Gateway (5296) -> API Master (SQL Server) -> business API (5196).
No browser redirects. The gateway preserves GET/PUT, request body, status and content type. API codes are stable; URL mappings are tenant-specific.

## Run locally
1. Start the existing business API using dotnet run --project api/DynamicForm.Api (applies its existing migrations).
2. Run database/Seed-ApiMaster.sql against DynamicFormPrototype in SSMS. This idempotent script owns the gateway table schema for this prototype; no EF migration is applied for the gateway.
3. Run dotnet run --project api/DynamicForm.Gateway.
4. In web, npm ci and npm run dev. Optional VITE_GATEWAY_URL and VITE_TENANT_ID (default 2).
5. GET http://localhost:5296/api/gateway/GET_CATEGORIES?page=1&limit=100 with X-Tenant-Id: 2.
6. Save the existing UI form including its required grid values and verify PUT /api/gateway/FORM_SAVE?static=true.
7. Change a tenant mapping to a deployed compatible API version on an explicitly allowed origin. No frontend rebuild is required.

## Verification checklist
- GET config, categories, dependent options, conditional rules, current record; PUT save.
- Unknown/inactive codes return 404; missing tenant and invalid parameters return 400.
- Unapproved destinations and upstream redirects return 502; upstream timeout returns 504.
- Verify tenant mapping isolation, existing TR-01 through TR-05, grid/component round trips and business validation errors.
- Browser network requests should target gateway only. CORS preflights may also appear.
- Run npm run build and node --experimental-strip-types --test tests/*.test.mjs from web with compatible Node.

## Limits
Prototype trusts X-Tenant-Id, like existing API; not production authentication. Restrict gateway and business API network access; authenticate and authorize tenant identity before production. Configure exact trusted origins and compatible API contracts. Only approved request headers and content type/status/body forwarded; business responses must not expose private URLs. Gateway buffers JSON responses; no streaming or automatic retry. SQL script is used instead of an unverified EF migration. No live v2 endpoint is supplied. Legacy option metadata supports only known categories endpoints.


## TR-06 — File stream forwarding
The feature branch adds POST FILE_UPLOAD and FILE_UPLOAD_RAW routes via the existing tenant-specific ApiMaster lookup. The proxy forwards the original request stream and Content-Type (including boundary), with a known Content-Length when supplied; no file-format-specific parsing. The business API reads either one multipart file section or the raw octet-stream using the same incremental SHA-256 and byte-count service. Default limits: 50 MiB individual file, 51 MiB request, 120-second upload timeout; regular API timeout stays 30 seconds. Uploads do not persist files or form data. Tenant identification is not authentication. See [final regression](TR-06-FINAL-REGRESSION.md) for setup, test evidence and release gate. Source implementation is committed; builds and runtime tests are pending. No merge without explicit approval.
