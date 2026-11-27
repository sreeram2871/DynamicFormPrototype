# Phase 6 — Middleware review

Baseline: `13f57fbdf132db098d30d71565cf08442b1ac9a4`. Branch: `refactor/phase-6-middleware`.

## Scope
Three business API middleware-directory source files reviewed. TenantResolutionMiddleware.cs receives two whitespace-only changes; CorrelationIdMiddleware.cs and ProblemDetailsExtensions.cs remain unchanged. No changes to Program.cs, Gateway, controllers, mappings, config, dependencies or database.

| File | Review |
|---|---|
| [TenantResolutionMiddleware.cs.md](TenantResolutionMiddleware.cs.md) | Header/query precedence, bypasses, error response and tenant extension |
| [CorrelationIdMiddleware.cs.md](CorrelationIdMiddleware.cs.md) | Header acceptance, Activity/GUID fallback and logging scope |
| [ProblemDetailsExtensions.cs.md](ProblemDetailsExtensions.cs.md) | ProblemDetails creation, distinction from active middleware |

## Pipeline
Exception handler → status code pages → correlation middleware → development Swagger (when enabled) → CORS → tenant middleware → controllers. Database migration in Program.cs occurs at startup, not per request. Gateway routing is a separate application. Prototype tenant identification does not establish authorization.

## Verification
From repository root:
```powershell
git diff 13f57fbdf132db098d30d71565cf08442b1ac9a4 HEAD -- api/DynamicForm.Api/Middleware
dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj
```
Expect only ternary wrapping and one blank line. Build and runtime checks not executed here. Start business API with isolated verification database because startup calls MigrateAsync. Compare equivalent baseline and branch requests. Direct API uses port 5196 with default local profile; gateway 5296. Examples assume those local settings.

| ID | Direct business API scenario | Expected |
|---|---|---|
| MW-01 | GET /api/v1/form-configurations with X-Tenant-Id: 2 | Existing tenant configuration response |
| MW-02 | Same GET with tenantId=2 query and no header | Existing tenant configuration response |
| MW-03 | Header tenant 2 and query tenant 1 | Header tenant wins |
| MW-04 | Invalid header and valid query | 400 TENANT_ID_REQUIRED; no fallback |
| MW-05 | Missing, zero, negative, noninteger or overflow tenant | 400 problem+json, same fields |
| MW-06 | OPTIONS without tenant | Tenant guard bypassed; CORS/downstream determines final status |
| MW-07 | /swagger in development | Tenant guard bypassed; Swagger handles available routes |
| MW-08 | Valid X-Correlation-ID up to 100 chars | Business API echoes supplied identifier |
| MW-09 | Missing/blank/overlong correlation header | Activity trace ID or GUID fallback |
| MW-10 | Invalid tenant with valid correlation ID | Same 400 body and correlation header under normal pipeline |
| MW-11 | Gateway request with valid tenant | Gateway-generated ID forwarded to business API |
| MW-12 | Existing controller validation errors | Existing statuses and problem bodies |

No runtime tests, SQL writes or new migrations were performed. Stop after Phase 6; wait for approval before merge or Phase 7.
