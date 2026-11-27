# formApi.ts

Source: [formApi.ts](../../../../web/src/api/formApi.ts). Baseline: `3f6865ddeda02cd9ae4ee70b4e32df65b6f79c8a`.

## 1. Overview
Tenant-aware frontend HTTP client. Sends business operations to the API Gateway using API codes, parses responses, collects conditional rules and configured options, loads/saves current tenant records, and preserves structured errors. It does not resolve API Master URLs, validate database ownership, render components or persist records directly.

## 2. Dependencies and consumers
Type-only imports from types/formConfig: ApiConfiguration, FieldOption, DynamicFieldConfig, RawFormConfig, PagedResponse; types/formRecord: FormRecord, SaveRecordPayload; types/validation: ApiProblemDetails. Runtime dependencies are browser fetch, URLSearchParams, Set, Error and Vite import.meta.env. No external HTTP library.

App.tsx imports all six public runtime exports (five functions and ApiError). Initialization loads getConfig/getRecord concurrently, resolves form metadata, loads independent API options, normalizes selections and loads dependent options. Dynamic conditional resolution calls getDependentFields. Refresh uses executeConfiguredApi through dynamicOptions.loadFieldOptions. Save converts current state to SaveRecordPayload, calls saveRecord and rebuilds state. App catches ApiError status 400/422 and maps problem fields and error arrays to UI; other failures use existing general error handling. useComponentDraft also passes executeConfiguredApi to loadApiFields; request freshness is handled by callers, not this client.

## 3. Constants and environment
| Constant | Existing expression/value | Responsibility |
|---|---|---|
| API_BASE_URL | import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:5296' | Gateway base URL |
| TENANT_ID | import.meta.env.VITE_TENANT_ID ?? '2' | Tenant header string |
| PAGE_SIZE | 100 | Requested page limit |

Nullish fallback does not replace an empty string. No tenant parsing, URL normalization, credentials, authentication or automatic retry is added here. Environment keys and defaults are preserved.

## 4. Detailed source breakdown
### request(path: string, init?: RequestInit): Promise<Response>
Private async function. Create plain headers object by spreading init?.headers ?? {}, then set X-Tenant-Id to TENANT_ID. Call fetch with concatenated base URL/path and {...init, headers, redirect:'error'}. The final headers and redirect fields override corresponding init properties. Default method is GET when unspecified. The try/catch surrounds fetch; fetch failure becomes Error('Cannot reach the server. Check that the API is running and try again.'). Non-2xx HTTP response does not by itself reject fetch. No explicit correlation header sent; gateway supplies its own. No timeout or AbortController introduced. Header spreading behavior is retained (not a general Headers normalization routine).

### requestJson<T>(path: string, message: string, init?: RequestInit): Promise<T>
Private async generic helper. Await request. If !response.ok, throw awaited readApiError(response,message). Else await response.json() and assert T. This assertion is compile-time only; it does not validate JSON. Successful malformed JSON can throw independently of readApiError. Supports both 200 and 201 responses; no special empty-body handling.

### getConfig(): Promise<RawFormConfig>
Public async function. requestJson<RawFormConfig> with /api/gateway/GET_FORM_CONFIG and fallback 'Loading the form configuration failed.' Uses default GET. Returns raw fields, dynamic definitions, controlling fields and optional component definitions; caller resolves metadata.

### getDependentFields(parentFieldKey: string, selectedValue: string): Promise<DynamicFieldConfig[]>
Public async function. Start fields=[], page=1, total=0. do/while ensures first page fetched. Each iteration constructs URLSearchParams with parentFieldKey, selectedValue, page and limit=100. GET /api/gateway/GET_CONDITIONAL_FIELDS? plus encoded query; fallback names parent key. Append ...result.items, replace total with result.total, increment page, continue while fields.length < total. Return accumulated list in arrival order. No page cap, duplicate check, progress guard, abort signal or shape validation in this function. Do not conflate with bounded configured options below.

### resolveBinding(binding: string, values: Record<string,string>): string | undefined
Private synchronous helper. Dollar-prefixed binding uses values[binding.slice(1)]; otherwise literal binding. No interpolation beyond leading dollar reference, no trimming, coercion or escaping here. Caller rejects falsy resolved values; URLSearchParams encodes them later.

### executeConfiguredApi(config: ApiConfiguration, values: Record<string,string>): Promise<FieldOption[]>
Public async function. Existing validation and execution order:
1. Require truthy responseMapping.items, value and label; otherwise throw 'Incomplete response mapping.'
2. Use config.apiCode when not nullish; otherwise map exact legacy /api/v1/categories to GET_CATEGORIES or regex-matching /api/v1/categories/{parentCategoryId}/dependent-options or {id} variant to GET_DEPENDENT_OPTIONS. Other legacy routes yield empty code. Require method GET and code in the two-operation allowlist; else 'Unsupported configured API code.' Explicit empty/unknown code does not fall back to legacy URL.
3. Build path '/api/gateway/' + code and empty URLSearchParams.
4. Iterate Object.entries(config.pathParameters ?? {}). Only dependent option code with exact key id or parentCategoryId is accepted; otherwise 'Unsupported API path parameter.' Resolve binding; falsy value throws 'Missing API path parameter: ' + key. Set query parentCategoryId regardless of accepted alias; later entries can replace earlier values. Missing configured bindings are not necessarily detected here if dictionary omitted; gateway validates target path parameters.
5. Iterate queryParameters entries. Case-insensitive reserved names page, limit, tenantid, parentcategoryid, id are rejected with 'Reserved API parameter: ' + key. Resolve binding, reject falsy with 'Missing API query parameter: ' + key; set other query parameters. Gateway independently restricts allowed query keys for selected API code, so passing this local check does not guarantee server acceptance.
6. Initialize options=[] and seen Set<string>. Loop page 1 through 1000 inclusive. Set page and limit=100 each iteration. requestJson<Record<string,unknown>>(path+'?'+query, 'Loading configured options failed.', {redirect:'error'}). Get items using configured responseMapping.items; total uses fixed result.total. Require items array, total number, safe integer and >=0; otherwise 'Invalid configured API response.'
7. For each item read mapped value and label via optional access. Value must be string or number, label string, String(value) nonempty, and normalized value not already seen across pages. Otherwise 'Invalid or duplicate configured option.' Add String(value) to seen and push {value:String(value),label}. No trimming, sorting or deduplication by label.
8. After page: options.length > total throws 'Inconsistent configured API pagination.'; equality returns options (including zero/empty result); otherwise empty items throws 'Incomplete configured API response.' Continue until cap; then throw 'Configured API pagination limit exceeded.'

### getRecord(): Promise<FormRecord | null>
Public async function. request('/api/gateway/GET_FORM_RECORD'). Any HTTP 404 returns null immediately; other unsuccessful statuses throw readApiError with fallback 'Loading the record failed.' Successful JSON asserted FormRecord. A gateway mapping-not-found 404 is indistinguishable from business-record absence in this current client; do not change that behavior in this phase.

### saveRecord(payload: SaveRecordPayload, isStatic: boolean): Promise<FormRecord>
Public async function. requestJson<FormRecord> with path /api/gateway/FORM_SAVE?static=${isStatic}, fallback 'Saving the form failed.', method PUT, Content-Type application/json and JSON.stringify(payload). request injects tenant header and redirect policy. No new payload fields or normalization here. Both existing update (200) and creation (201) handled as success; caller handles refreshed UI values.

### ApiError extends Error
Public class. Readonly status:number and problem:ApiProblemDetails. Constructor(message:string,status:number,problem:ApiProblemDetails) calls super(message), sets name='ApiError', status and problem. Maintains instanceof Error and structured data for App. Does not derive status from problem payload.

### readApiError(response: Response, fallback: string): Promise<ApiError>
Private async function. Try await response.json() as ApiProblemDetails. Flatten Object.values(body.errors ?? {}) and choose first truthy expression: messages.join(' '), body.detail, body.title, fallback. Return ApiError with actual HTTP response.status and original body. If JSON parsing or subsequent access/processing throws, return ApiError(fallback+' (HTTP '+response.status+').', response.status, {}). It returns an error object; requestJson/getRecord throw it. Empty valid object uses plain fallback rather than HTTP-suffixed fallback. No extra filtering of messages or problem extensions.

## 5. Gateway interaction and API codes
| Frontend operation | Gateway code | HTTP method | Existing business route |
|---|---|---|---|
| getConfig | GET_FORM_CONFIG | GET | /api/v1/form-configurations |
| getDependentFields | GET_CONDITIONAL_FIELDS | GET | /api/v1/conditional-field-rules |
| executeConfiguredApi | GET_CATEGORIES | GET | /api/v1/categories |
| executeConfiguredApi | GET_DEPENDENT_OPTIONS | GET | /api/v1/categories/{parentCategoryId}/dependent-options |
| getRecord | GET_FORM_RECORD | GET | /api/v1/form-records/current |
| saveRecord | FORM_SAVE | PUT | /api/v1/form-records/current |

All actual HTTP requests target /api/gateway/{code}, not the business route column. Gateway Program validates positive tenant header and code, resolves active tenant/code/method mapping in API Master, builds an approved target with path/query checks, forwards method/body/tenant/correlation, and returns upstream status/content type/body. Target routes above reflect existing supported operations; database mapping controls actual destination. Gateway generates correlation ID, adds no-store, rejects unexpected upstream redirects, and reports failures through Problem Details. Gateway query allowlist: categories/options page and limit (plus consumed positive path parameter for options); conditional page, limit, parentFieldKey, selectedValue; save static; others none. Client never reads API Master directly.

## 6. Refactoring decisions
Six whitespace-only changes: wrap getConfig request arguments; wrap configured path-parameter guard; wrap reserved query-parameter guard; wrap configured page request arguments; wrap configured option validation condition; wrap readApiError constructor arguments. Existing commas, punctuation, expressions, evaluation order, imports, exports and error text retained. No new logic, endpoint, dependency, environment key or HTTP calls.

## 7. Edge cases and deferred work
Conditional-field pagination has no progress/cap safeguard, unlike configured options. Configured API allows arbitrary nonreserved query keys locally but gateway can reject them. getRecord treats any 404 as absence. JSON assertions are not runtime schema validation. Transport catch collapses network/redirect failures into one message. Existing exact string checks and value normalization remain. Adding retries, request cancellation, shared pagination abstractions, typed runtime validation, correlation propagation or distinguishing gateway 404 from upstream absence would change behavior; defer for separate approval.

## 8. Verification
Static exact comparison after commit; build/lint/network/runtime tests not executed here. See [module checklist](README.md).
