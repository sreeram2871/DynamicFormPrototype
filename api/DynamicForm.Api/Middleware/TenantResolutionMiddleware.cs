using Microsoft.AspNetCore.Mvc;

namespace DynamicForm.Api.Middleware;

internal static class TenantHeader
{
    public const string HeaderName = "X-Tenant-Id";
}

// Local prototype tenant identification. Authentication/authorization is intentionally out of scope.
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
        var rawTenantId = hasHeader
            ? rawHeader.ToString()
            : context.Request.Query["tenantId"].ToString();

        if (!int.TryParse(rawTenantId, out var tenantId) || tenantId <= 0)
        {
            var problem = new ProblemDetails
            {
                Type = "https://example.invalid/problems/tenant-required",
                Title = "Tenant identifier required",
                Status = StatusCodes.Status400BadRequest,
                Detail = $"Provide a positive integer in the '{TenantHeader.HeaderName}' header or 'tenantId' query parameter.",
                Instance = context.Request.Path
            };
            problem.Extensions["code"] = "TENANT_ID_REQUIRED";

            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            context.Response.ContentType = "application/problem+json";
            await context.Response.WriteAsJsonAsync(
                problem,
                options: null,
                contentType: "application/problem+json",
                cancellationToken: context.RequestAborted);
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
