# CorrelationIdMiddleware.cs

Source: [CorrelationIdMiddleware.cs](../../../../api/DynamicForm.Api/Middleware/CorrelationIdMiddleware.cs). Baseline: `13f57fbdf132db098d30d71565cf08442b1ac9a4`.

## Overview
Associates a correlation identifier with the business API request, response and logging scope for tracing. It does not resolve tenant or authenticate requests.

## Dependencies and consumers
System.Diagnostics supplies Activity.Current and TraceId. ASP.NET Core implicit imports supply HttpContext, RequestDelegate, ILogger, Guid and Dictionary. Program.cs registers middleware after exception handler and status code pages, before Swagger, CORS and tenant middleware. Gateway Program creates its own correlation ID; ApiProxyService forwards X-Correlation-ID to business API.

## Source-order explanation
Internal sealed class with primary constructor (RequestDelegate next, ILogger<CorrelationIdMiddleware> logger). InvokeAsync(HttpContext context):
- Read X-Correlation-ID request header via ToString().
- Retain supplied ID exactly when nonblank and length <=100; otherwise use Activity.Current?.TraceId.ToString() if available, or Guid.NewGuid().ToString("N").
- Assign context.TraceIdentifier and response X-Correlation-ID header to selected string.
- Begin a logging scope with Dictionary<string, object> entry CorrelationId, await next(context) inside using block. Scope disposal occurs when leaving block, including exceptional completion.

The method has no custom catch, normalization, trimming or format restriction beyond length/whitespace. It does not change HTTP status or response payload. Correlation IDs are diagnostic, not credentials.

## Refactoring
Source preserved byte-for-byte; short existing method is already clear. No scope lifetime, header, fallback order or public/internal signature changed.

## Edge cases
Blank or >100-character supplied IDs take fallback; accepted values need not be GUIDs. Multiple values may be combined by header ToString(); no explicit duplicate check. If Activity exists its trace ID is selected even if a GUID could otherwise be generated. The business header is set before next; downstream middleware may alter headers, and exception handling can affect what reaches the client. Gateway creates and exposes its own ID and does not automatically forward every upstream header.

## Deferred improvements
Additional format validation, tracing propagation changes, response OnStarting behavior and centralized constants would affect diagnostic behavior or scope. Not implemented.

## Verification
Source blob retained; runtime tests pending. See module README.
