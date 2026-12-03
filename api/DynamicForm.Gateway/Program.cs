using DynamicForm.Gateway.Data;
using Microsoft.AspNetCore.Http.Features;
using DynamicForm.Gateway.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddProblemDetails();
builder.Services.AddDbContext<GatewayDbContext>(o => o.UseSqlServer(
    builder.Configuration.GetConnectionString("DefaultConnection")));
builder.Services.AddScoped<ApiRoutingService>();
var uploadPolicy = new UploadPolicy(builder.Configuration);
uploadPolicy.Validate();
builder.Services.AddSingleton(uploadPolicy);
builder.Services.AddHttpClient<ApiProxyService>(c => c.Timeout = Timeout.InfiniteTimeSpan)
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler
    {
        AllowAutoRedirect = false,
        UseCookies = false,
        UseProxy = false
    });
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(builder.Configuration["Gateway:FrontendOrigin"] ?? "http://localhost:5173")
    .AllowAnyHeader().AllowAnyMethod().WithExposedHeaders("X-Correlation-ID")));

var app = builder.Build();
app.UseExceptionHandler();
app.UseCors();

app.MapMethods("/api/gateway/{code}", new[] { "GET", "PUT", "POST", "PATCH", "DELETE" },
    async (string code, HttpContext ctx, ApiRoutingService routes, ApiProxyService proxy, UploadPolicy uploads) =>
{
    var ct = ctx.RequestAborted;
    ctx.Response.Headers["Cache-Control"] = "no-store";
    var correlation = Guid.NewGuid().ToString("N");
    ctx.Response.Headers["X-Correlation-ID"] = correlation;
    if (!int.TryParse(ctx.Request.Headers["X-Tenant-Id"], out var tenant) || tenant <= 0)
        return Results.Problem(statusCode: 400, title: "Tenant identifier required");
    if (!System.Text.RegularExpressions.Regex.IsMatch(code, @"\A[A-Z][A-Z0-9_]{0,99}\z"))
        return Results.Problem(statusCode: 400, title: "Invalid API code");
    ApiMaster? route;
    try
    {
        route = await routes.ResolveAsync(tenant, code, ctx.Request.Method, ct);
    }
    catch (System.Data.Common.DbException)
    {
        return Results.Problem(statusCode: 503, title: "Routing store unavailable");
    }
    if (route is null)
        return Results.Problem(statusCode: 404, title: "API mapping not found");
    var target = routes.BuildTarget(route, ctx.Request.Query);
    if (target.Uri is null)
        return Results.Problem(statusCode: target.Status, title: target.Error);
    var isUpload = uploads.IsUpload(code);
    if (isUpload)
    {
        if (ctx.Request.ContentLength > uploads.LimitFor(code))
            return Results.Problem(statusCode: 413, title: "Upload too large");
        var sizeFeature = ctx.Features.Get<IHttpMaxRequestBodySizeFeature>();
        if (sizeFeature is null || sizeFeature.IsReadOnly)
            return Results.Problem(statusCode: 500, title: "Upload request limit unavailable");
        sizeFeature.MaxRequestBodySize = uploads.LimitFor(code);
    }
    if (code is "FILE_VIEW" or "FILE_DOWNLOAD")
        return proxy.StreamFile(target.Uri, tenant, correlation, TimeSpan.FromSeconds(300));
    return await proxy.ForwardAsync(ctx, target.Uri, tenant, correlation,
        TimeSpan.FromSeconds(isUpload ? uploads.TimeoutFor(code) : 30));
});

app.Run();