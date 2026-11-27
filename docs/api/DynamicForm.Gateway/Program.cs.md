# Program.cs — Gateway startup and request orchestration

## 1. Overview
The top-level ASP.NET Core entry point builds the gateway host, registers dependencies and maps the single gateway route. It orchestrates routing and forwarding; it does not execute business form logic.

## 2. Dependencies
- `DynamicForm.Gateway.Data`: [GatewayDbContext and ApiMaster](Data/GatewayDbContext.cs.md).
- `DynamicForm.Gateway.Services`: [ApiRoutingService](Services/ApiRoutingService.cs.md) and [ApiProxyService](Services/ApiProxyService.cs.md).
- EF Core SQL Server provider; ASP.NET Core hosting, DI, CORS, HTTP and Problem Details (including implicit imports).
- [appsettings.json](appsettings.json.md), [launchSettings.json](Properties/launchSettings.json.md).
- Callers: browser API client [formApi.ts](../../../../web/src/api/formApi.ts), or other HTTP clients. The database seed script supplies route records; the business API receives forwarded HTTP requests.

## 3. Detailed breakdown (source order)
| Block | What, why and how |
|---|---|
| Imports | Make the existing context/services and EF registration available. |
| WebApplication.CreateBuilder(args) | Creates host/configuration/services from defaults, environment and command line. |
| AddProblemDetails() | Registers standardized problem response support. |
| AddDbContext | Registers the scoped context with SQL Server using DefaultConnection; no database creation here. |
| AddScoped<ApiRoutingService>() | Gives routing service a request scope compatible with its context. |
| AddHttpClient<ApiProxyService>() | Typed client supplies the proxy with HttpClient; timeout is 30 seconds. |
| ConfigurePrimaryHttpMessageHandler | Disables automatic redirect, cookies and proxy usage. Redirect targets cannot bypass the explicit destination checks via automatic redirects. |
| AddCors | Default CORS policy allows the configured frontend origin (fallback http://localhost:5173), all request headers/methods, and exposes X-Correlation-ID to browser JavaScript. CORS is not authentication. |
| builder.Build() | Builds host and DI container. |
| UseExceptionHandler(); UseCors() | Existing middleware order: exception handling then CORS. |
| MapMethods | Registers /api/gateway/{code} for GET, PUT, POST, PATCH, DELETE. Lambda binds route code, HttpContext and DI services. |
| RequestAborted | Captures cancellation associated with incoming connection and passes it to lookup. |
| Cache-Control | Sets no-store before validation; clients should not cache these endpoint responses. |
| Guid.NewGuid().ToString("N") | Generates a new correlation ID (32 hex characters, no hyphens); sets response header before validation. |
| Tenant check | Parses X-Tenant-Id as int and requires >0; otherwise returns 400, Tenant identifier required. No authentication or lookup of tenant ownership here. |
| Regex.IsMatch | Requires uppercase ASCII letter followed by 0–99 uppercase letters, digits or underscores; absolute anchors prevent extra characters. Invalid code returns 400, Invalid API code. |
| ApiMaster? route / try | Await ResolveAsync with tenant, code, original method and cancellation. DbException becomes 503, Routing store unavailable. |
| Null route | Returns 404, API mapping not found. |
| BuildTarget | Passes the mapping and incoming query collection; a null URI returns the supplied error status/title. |
| ForwardAsync | Forwards only after destination validation; returns the proxy's IResult. |
| app.Run() | Starts the host and waits for shutdown. |

```mermaid
sequenceDiagram
 participant C as Client
 participant G as Gateway endpoint
 participant R as Routing service
 participant D as SQL Server ApiMaster
 participant P as Proxy
 participant B as Business API
 C->>G: HTTP method + API code + tenant
 G->>G: Set correlation / validate inputs
 G->>R: ResolveAsync
 R->>D: Match active tenant/code/method
 D-->>R: Mapping or null
 R-->>G: Mapping or null
 G->>R: BuildTarget
 R-->>G: URI or error
 G->>P: ForwardAsync (valid URI)
 P->>B: HTTP request
 B-->>P: Status and content
 P-->>G: IResult
 G-->>C: Status and content
```

## 4. Refactoring notes
Whitespace only: blank lines between startup phases, handler initializer layout, multiline try/catch and guard layout. The original calls, order, route, literals, conditions and middleware sequence remain unchanged.

## 5. Edge cases and gotchas
HEAD and OPTIONS are not listed as endpoint methods; CORS middleware can handle preflight separately. A caller-provided correlation ID is not reused by this endpoint. Only DbException is explicitly caught around the lookup; other exceptions reach host exception handling. Missing/inactive mappings are not automatically retried or defaulted to another tenant. Startup does not migrate or seed ApiMaster.

## 6. Future improvement suggestions (not implemented)
Authentication/authorization, rate limits, health checks, route caching, broader exception mapping and configuration validation would affect architecture or observable behavior; require separate design and approval.

## 7. Verification
Static formatting comparison passed; compilation and live HTTP/SQL checks pending. See [module review](README.md).
