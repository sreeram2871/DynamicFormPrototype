# ProblemDetailsExtensions.cs

Source: [ProblemDetailsExtensions.cs](../../../../api/DynamicForm.Api/Middleware/ProblemDetailsExtensions.cs). Baseline: `13f57fbdf132db098d30d71565cf08442b1ac9a4`.

## Overview
Utility extension for constructing an ASP.NET Core ProblemDetails object with a machine-readable error code. Despite its directory, it is not a pipeline middleware and has no InvokeAsync.

## Dependencies and consumers
Microsoft.AspNetCore.Mvc supplies ProblemDetails; HttpContext is available from ASP.NET Core implicit imports. CategoriesController, ConfigController and RecordController currently declare their own CreateProblem helpers rather than calling this extension in the inspected source. TenantResolutionMiddleware constructs its own specific tenant error. Program.cs separately configures invalid model-state responses and registers AddProblemDetails. Do not claim this helper currently handles all errors.

## Source-order explanation
Internal static class ProblemDetailsExtensions, public static ProblemDetails ToProblemDetails(this HttpContext context, int status, string title, string detail, string code).
| Parameter | Purpose |
|---|---|
| context | Supplies request path for Instance |
| status | Assigned to ProblemDetails.Status |
| title | Assigned to Title |
| detail | Assigned to Detail |
| code | Builds Type suffix and original Extensions["code"] |

Constructs ProblemDetails. Type interpolates https://example.invalid/problems/ plus code.ToLowerInvariant().Replace('_', '-'). Title, Status, Detail and Instance are copied; Extensions["code"] retains original code. Returns the object; does not serialize it, set response status/content type or terminate the pipeline. Caller is responsible for returning/writing it.

## Refactoring
Source retained byte-for-byte. No callers changed or helper removed. Consolidating controller-specific response construction is a separate review task, not part of middleware cleanup.

## Edge cases
No input validation; null code would fail on ToLowerInvariant despite nonnullable signature. No URI escaping beyond lowercase and underscore replacement. Error code and derived Type suffix are distinct. Tenant error Type is explicitly tenant-required, not the automatic tenant-id-required suffix; replacing its construction with this helper naively would change the response.

## Deferred improvements
Investigate usage and equivalent response construction before consolidating or deleting helpers. Preserve special Type strings and validation extensions. No changes applied.

## Verification
Source blob retained; runtime tests pending.
