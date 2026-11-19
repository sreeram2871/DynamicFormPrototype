namespace DynamicForm.Api.Middleware;

internal static class TenantHeader
{
    public const string HeaderName = "X-Tenant-Id";
}

// Simple POC-level tenant identification: every API request must carry a valid X-Tenant-Id
// header (positive integer). No full authentication/authorization system is introduced - this
// is intentionally the simplest mechanism that still prevents cross-tenant data access.
internal sealed class TenantResolutionMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        // CORS preflight requests never carry custom headers; let them through untouched.
        // Swagger's own UI/JSON assets are dev tooling, not tenant data, so they are exempt too.
        if (HttpMethods.IsOptions(context.Request.Method) || context.Request.Path.StartsWithSegments("/swagger"))
        {
            await next(context);
            return;
        }

        if (!context.Request.Headers.TryGetValue(TenantHeader.HeaderName, out var raw) ||
            !int.TryParse(raw, out var tenantId) ||
            tenantId <= 0)
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            await context.Response.WriteAsJsonAsync(new
            {
                error = $"A valid '{TenantHeader.HeaderName}' header (positive integer) is required.",
            });
            return;
        }

        context.Items[TenantHeader.HeaderName] = tenantId;
        await next(context);
    }
}

internal static class HttpContextTenantExtensions
{
    // Only valid after TenantResolutionMiddleware has run (i.e. from inside a controller action).
    public static int GetTenantId(this HttpContext context) => (int)context.Items[TenantHeader.HeaderName]!;
}
