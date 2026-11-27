namespace DynamicForm.Gateway.Services;

public sealed class ApiProxyService(HttpClient client, ILogger<ApiProxyService> logger)
{
    public async Task<IResult> ForwardAsync(HttpContext ctx, Uri target, int tenant, string correlation)
    {
        using var request = new HttpRequestMessage(new HttpMethod(ctx.Request.Method), target);
        request.Headers.TryAddWithoutValidation("X-Tenant-Id", tenant.ToString());
        request.Headers.TryAddWithoutValidation("X-Correlation-ID", correlation);
        if (ctx.Request.Headers.TryGetValue("Accept", out var accept))
            request.Headers.TryAddWithoutValidation("Accept", accept.ToArray());
        if (ctx.Request.Method is not ("GET" or "HEAD"))
        {
            request.Content = new StreamContent(ctx.Request.Body);
            if (ctx.Request.ContentType is { } type)
                request.Content.Headers.TryAddWithoutValidation("Content-Type", type);
        }
        try
        {
            using var response = await client.SendAsync(request, ctx.RequestAborted);
            var status = (int)response.StatusCode;
            if (status >= 300 && status < 400)
                return Results.Problem(statusCode: 502, title: "Unexpected upstream redirect");
            logger.LogInformation("Gateway request {Correlation} tenant {Tenant} status {Status}", correlation, tenant, status);
            // Buffer before returning so upstream failures never produce a partial success response.
            var body = await response.Content.ReadAsByteArrayAsync(ctx.RequestAborted);
            return new UpstreamResult(status, response.Content.Headers.ContentType?.ToString(), body);
        }
        catch (OperationCanceledException) when (!ctx.RequestAborted.IsCancellationRequested)
        {
            return Results.Problem(statusCode: 504, title: "Business API timed out");
        }
        catch (HttpRequestException)
        {
            return Results.Problem(statusCode: 502, title: "Business API unavailable");
        }
    }

    private sealed record UpstreamResult(int Status, string? ContentType, byte[] Body) : IResult
    {
        public async Task ExecuteAsync(HttpContext context)
        {
            context.Response.StatusCode = Status;
            if (ContentType is not null)
                context.Response.ContentType = ContentType;
            if (Status != 204 && Body.Length > 0)
                await context.Response.Body.WriteAsync(Body, context.RequestAborted);
        }
    }
}