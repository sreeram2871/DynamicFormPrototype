# Dynamic Form Prototype — API reference

Default local origins: gateway http://localhost:5296; business API http://localhost:5196. All browser business calls go through the gateway using X-Tenant-Id and a stable API code. Default frontend tenant is 2, configurable using VITE_TENANT_ID.

## API catalog
| Method | Gateway path | Seeded business route | Purpose |
|---|---|---|---|
| GET | /api/gateway/GET_FORM_CONFIG | /api/v1/form-configurations | Form metadata |
| GET | /api/gateway/GET_CATEGORIES | /api/v1/categories | Parent choices |
| GET | /api/gateway/GET_DEPENDENT_OPTIONS | /api/v1/categories/{parentCategoryId}/dependent-options | Child choices |
| GET | /api/gateway/GET_CONDITIONAL_FIELDS | /api/v1/conditional-field-rules | Applicable conditional fields |
| GET | /api/gateway/GET_FORM_RECORD | /api/v1/form-records/current | Current tenant record |
| PUT | /api/gateway/FORM_SAVE | /api/v1/form-records/current | Create/update form |
| POST | /api/gateway/FILE_UPLOAD | /api/v1/files/upload | One multipart file |
| POST | /api/gateway/FILE_UPLOAD_RAW | /api/v1/files/upload/raw | Raw binary |

Gateway binds parentCategoryId to the business path, permits page/limit on collection APIs and parentFieldKey/selectedValue on conditional lookup. FORM_SAVE permits static=true/false. Collection default page size 50, maximum 100; client requests 100. Upload routes require no query parameters. Direct business API retains legacy aliases and tenant query fallback; gateway requires tenant header. See [routing source](api/DynamicForm.Gateway/Services/ApiRoutingService.cs).

## Examples (PowerShell)
```powershell
curl.exe -i -H "X-Tenant-Id: 2" "http://localhost:5296/api/gateway/GET_FORM_CONFIG"
curl.exe -i -H "X-Tenant-Id: 2" "http://localhost:5296/api/gateway/GET_CATEGORIES?page=1&limit=100"
# Replace 17 with an actual tenant-owned category ID.
curl.exe -i -H "X-Tenant-Id: 2" "http://localhost:5296/api/gateway/GET_DEPENDENT_OPTIONS?parentCategoryId=17"
curl.exe -i -H "X-Tenant-Id: 2" "http://localhost:5296/api/gateway/GET_CONDITIONAL_FIELDS?parentFieldKey=category&selectedValue=Finance"
curl.exe -i -H "X-Tenant-Id: 2" "http://localhost:5296/api/gateway/GET_FORM_RECORD"
```
Config returns fields, controllingFields, componentDefinitions and tenant metadata. List calls return paginated items. Save payload includes name, category/categoryId, categoryDependentOptionId, studentStatus, priority, dynamicFields, components and grids. Grid payload contains gridKey and rows with rowId, componentKey and values. Use actual active IDs and applicable required fields. Creation 201, update 200; read may return 404 if no record. Full sample in [END_TO_END_FLOW.md](END_TO_END_FLOW.md), Section 8.

## File uploads
```powershell
curl.exe -i -H "X-Tenant-Id: 2" -F "file=@Employees.xlsx" http://localhost:5296/api/gateway/FILE_UPLOAD
curl.exe -i -H "X-Tenant-Id: 2" -H "Content-Type: application/octet-stream" --data-binary "@Employees.csv" http://localhost:5296/api/gateway/FILE_UPLOAD_RAW
Get-FileHash Employees.xlsx -Algorithm SHA256
```
Postman multipart: Body > form-data, key file, type File. Let the client generate Content-Type and boundary. Raw mode sends file bytes, not JSON/base64. Both return 200 JSON with success, message, tenantId, fileName (null for raw), contentType, fileSizeBytes, sha256 (uppercase), correlationId. Hash only file bytes. Compare with independent original hash and byte count. No storage or semantic parsing. Defaults: 50 MiB file, 51 MiB total request, 120 s upload timeout; ordinary API timeout 30 s.

## Routing and errors
Program validates uppercase API code and positive tenant, then ResolveAsync finds an active tenant/code/method mapping. BuildTarget validates allowed origin, parameters and destination. ForwardAsync forwards original method, tenant, correlation, body stream, Content-Type and known Content-Length; redirects are disabled. Gateway relays status, content type and body, not all upstream headers. It generates X-Correlation-ID and Cache-Control:no-store.
| Status | Meaning |
|---|---|
| 200 / 201 | Valid result / created record |
| 400 | Invalid tenant/code/parameter or malformed upload/request |
| 404 | Missing mapping or resource |
| 409 / 422 | Conflicting rules or domain validation |
| 413 | File/request too large |
| 415 | Unsupported upload media type |
| 500 | Unexpected application/configuration error |
| 502 | Unapproved destination, upstream redirect/unavailability |
| 503 | Routing store unavailable |
| 504 | Upstream timeout |
Problem Details is used for errors; exact extensions differ by layer. Client disconnect may terminate the connection rather than deliver an HTTP status. Tenant headers are not production authentication.

## Sources
[formApi.ts](web/src/api/formApi.ts), [gateway Program.cs](api/DynamicForm.Gateway/Program.cs), [ApiProxyService](api/DynamicForm.Gateway/Services/ApiProxyService.cs), [controllers](api/DynamicForm.Api/Controllers), [DTOs](api/DynamicForm.Api/Dtos).
