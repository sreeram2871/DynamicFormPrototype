namespace DynamicForm.Api.Middleware;

internal static class TenantHeader
{
    public const string HeaderName = "X-Tenant-Id";
}

// Simple POC tenant identification. Existing clients use X-Tenant-Id; the BRD's
// example endpoints may provide tenantId as a query parameter instead.
internal sealed class TenantResolutionMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        if (HttpMethods.IsOptions(context.Request.Method) ||
            context.Request.Path.StartsWithSegments("/swagger"))
        {
            await next(context);
            return;
        }

        var hasHeader = context.Request.Headers.TryGetValue(TenantHeader.HeaderName, out var rawHeader);
        var rawTenantId = hasHeader ? rawHeader.ToString() : context.Request.Query["tenantId"].ToString();

        if (!int.TryParse(rawTenantId, out var tenantId) || tenantId <= 0)
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            await context.Response.WriteAsJsonAsync(new
            {
                error = $"A valid '{TenantHeader.HeaderName}' header or 'tenantId' query parameter (positive integer) is required.",
            });
            return;
        }

        context.Items[TenantHeader.HeaderName] = tenantId;
        await next(context);
    }
}

internal static class HttpContextTenantExtensions
{
    public static int GetTenantId(this HttpContext context) =>
        (int)context.Items[TenantHeader.HeaderName]!;
}