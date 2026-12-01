# Dynamic API Gateway (prototype)
React -> Gateway (5296) -> API Master (SQL Server) -> business API (5196).
No browser redirects. The gateway preserves GET/PUT/POST and other supported methods, request body, status and content type. API codes are stable; URL mappings are tenant-specific.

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
Prototype trusts X-Tenant-Id, like existing API; not production authentication. Restrict gateway and business API network access; authenticate and authorize tenant identity before production. Configure exact trusted origins and compatible API contracts. Only approved request headers and content type/status/body forwarded; business responses must not expose private URLs. Gateway streams request bodies and buffers JSON responses; no automatic retry. SQL script is used instead of an unverified EF migration. No live v2 endpoint is supplied. Legacy option metadata supports only known categories endpoints.

## File streaming (TR-06)
The existing gateway supports POST FILE_UPLOAD and FILE_UPLOAD_RAW, configured in ApiMaster per tenant/code/method. It forwards request streams, original content type and known content length without parsing file formats. The business API consumes one multipart file section or raw octet-stream, calculates SHA-256 and byte count incrementally, and returns validation JSON without storing files or modifying form records. Defaults: 50 MiB file, 51 MiB request, 120-second upload timeout (regular requests 30 seconds). The top-right Upload File action opens an independent modal; success closes it with a short notification, failure permits retry. See the root BRD and END_TO_END_FLOW.md for the full behavior and the existing regression plan for tests. Runtime verification is recorded separately; tenant identification is not authentication.
