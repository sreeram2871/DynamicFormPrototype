# TenantResolutionMiddleware.cs

Source: [TenantResolutionMiddleware.cs](../../../../api/DynamicForm.Api/Middleware/TenantResolutionMiddleware.cs). Baseline: `13f57fbdf132db098d30d71565cf08442b1ac9a4`.

## Overview
Resolves a positive integer tenant identifier for the business API. This is prototype identification, not authentication or authorization. The file also defines the shared header/key constant and a context extension used by controllers.

## Dependencies and consumers
Microsoft.AspNetCore.Mvc supplies ProblemDetails. ASP.NET Core implicit imports supply HttpContext, HttpMethods, RequestDelegate and JSON response extensions. Program.cs registers this middleware after CORS, with correlation middleware earlier in the pipeline. CategoriesController, ConfigController and RecordController call HttpContext.GetTenantId(). The separate Gateway validates the header before forwarding it; the business API also supports a query fallback on direct requests.

## Source-order explanation
### TenantHeader
Internal static class. Public const string HeaderName is X-Tenant-Id; it is both request header name and HttpContext.Items key. No instance or state.

### TenantResolutionMiddleware(RequestDelegate next)
Internal sealed class with primary constructor capturing the downstream delegate. InvokeAsync(HttpContext context) returns Task and performs these operations:
1. If request method is OPTIONS or Path.StartsWithSegments("/swagger"), await next and return without setting the tenant. This is a segment match, not an arbitrary substring match.
2. TryGetValue on request headers using TenantHeader.HeaderName. If present, use rawHeader.ToString(); otherwise read Query["tenantId"].ToString(). A present but empty/invalid header does not fall back to query.
3. int.TryParse(rawTenantId, out tenantId) and tenantId > 0 determine validity. The existing overload's parsing semantics remain unchanged.
4. Invalid input constructs ProblemDetails (see table below), sets response status and content type, awaits WriteAsJsonAsync with options null, explicit content type application/problem+json and context.RequestAborted, then returns without invoking next.
5. Valid input stores the boxed int in context.Items[TenantHeader.HeaderName] and awaits next exactly once.

| Error member | Existing value |
|---|---|
| Type | https://example.invalid/problems/tenant-required |
| Title | Tenant identifier required |
| Status | 400 |
| Detail | Provide a positive integer in the 'X-Tenant-Id' header or 'tenantId' query parameter. |
| Instance | context.Request.Path |
| Extensions["code"] | TENANT_ID_REQUIRED |
| Response content type | application/problem+json |

### HttpContextTenantExtensions
Internal static class, public static int GetTenantId(this HttpContext context). Casts context.Items[TenantHeader.HeaderName]! to int. Assumes the middleware already set a valid boxed int. The null-forgiving operator only suppresses compiler analysis; it does not add a runtime check. Do not call on bypassed paths unless the tenant has otherwise been set.

## Refactoring
Split the existing header/query ternary into three lines; insert one blank line between problem construction and response writing. No executable tokens, precedence, validation, response fields, cancellation or downstream invocation changed.

## Edge cases
Header takes priority even if invalid. Missing/empty input, noninteger text, overflow, zero and negatives are rejected; duplicate header/query values can become comma-joined text and fail parsing. The middleware validates syntax, not tenant existence or caller entitlement. OPTIONS and Swagger bypass do not guarantee that downstream routes exist or succeed. Gateway header-only validation differs from direct business API fallback. No change to these behaviors.

## Deferred improvements
Authentication, tenant authorization, stricter parsing, configurable bypasses or a defensive GetTenantId result would change behavior/contracts and are outside scope.

## Verification
Static comparison of exact intended whitespace edits; runtime cases are listed in README.md. No build or HTTP tests executed here.
