using System.Diagnostics;

namespace DynamicForm.Api.Middleware;

internal sealed class CorrelationIdMiddleware(RequestDelegate next, ILogger<CorrelationIdMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var suppliedId = context.Request.Headers["X-Correlation-ID"].ToString();
        var correlationId = !string.IsNullOrWhiteSpace(suppliedId) && suppliedId.Length <= 100
            ? suppliedId
            : Activity.Current?.TraceId.ToString() ?? Guid.NewGuid().ToString("N");

        context.TraceIdentifier = correlationId;
        context.Response.Headers["X-Correlation-ID"] = correlationId;

        using (logger.BeginScope(new Dictionary<string, object>
        {
            ["CorrelationId"] = correlationId
        }))
        {
            await next(context);
        }
    }
}
