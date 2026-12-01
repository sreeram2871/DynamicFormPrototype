namespace DynamicForm.Gateway.Services;

public sealed class ApiProxyService(HttpClient client, ILogger<ApiProxyService> logger)
{
    public async Task<IResult> ForwardAsync(HttpContext ctx, Uri target, int tenant, string correlation, TimeSpan timeout)
    {
        var started = System.Diagnostics.Stopwatch.StartNew();
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ctx.RequestAborted);
        deadline.CancelAfter(timeout);
        var cancellationToken = deadline.Token;
        using var request = new HttpRequestMessage(new HttpMethod(ctx.Request.Method), target);
        request.Headers.TryAddWithoutValidation("X-Tenant-Id", tenant.ToString());
        request.Headers.TryAddWithoutValidation("X-Correlation-ID", correlation);
        if (ctx.Request.Headers.TryGetValue("Accept", out var accept))
            request.Headers.TryAddWithoutValidation("Accept", accept.ToArray());
        if (ctx.Request.Method is not ("GET" or "HEAD"))
        {
            request.Content = new StreamContent(ctx.Request.Body);
            if (ctx.Request.ContentLength is long length)
                request.Content.Headers.ContentLength = length;
            if (ctx.Request.ContentType is { } type)
                request.Content.Headers.TryAddWithoutValidation("Content-Type", type);
        }
        try
        {
            logger.LogInformation("Forwarding gateway request {Correlation} tenant {Tenant} method {Method} declared bytes {Length}",
                correlation, tenant, ctx.Request.Method, ctx.Request.ContentLength);
            using var response = await client.SendAsync(request, cancellationToken);
            var status = (int)response.StatusCode;
            if (status >= 300 && status < 400)
                return Results.Problem(statusCode: 502, title: "Unexpected upstream redirect");
            logger.LogInformation("Gateway request {Correlation} tenant {Tenant} status {Status} elapsed ms {Elapsed}", correlation, tenant, status, started.ElapsedMilliseconds);
            // Buffer before returning so upstream failures never produce a partial success response.
            var body = await response.Content.ReadAsByteArrayAsync(cancellationToken);
            return new UpstreamResult(status, response.Content.Headers.ContentType?.ToString(), body);
        }
        catch (OperationCanceledException) when (!ctx.RequestAborted.IsCancellationRequested)
        {
            logger.LogWarning("Gateway timeout {Correlation} tenant {Tenant}", correlation, tenant);
            return Results.Problem(statusCode: 504, title: "Business API timed out");
        }
        catch (BadHttpRequestException ex) when (ex.StatusCode is 400 or 413)
        {
            return Results.Problem(statusCode: ex.StatusCode, title: "Invalid or oversized request body");
        }
        catch (HttpRequestException ex)
        {
            ctx.RequestAborted.ThrowIfCancellationRequested();
            for (Exception? error = ex; error is not null; error = error.InnerException)
                if (error is BadHttpRequestException bad && bad.StatusCode is 400 or 413)
                    return Results.Problem(statusCode: bad.StatusCode, title: "Invalid or oversized request body");
            if (deadline.IsCancellationRequested)
                return Results.Problem(statusCode: 504, title: "Business API timed out");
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