using DynamicForm.Gateway.Data;
using DynamicForm.Gateway.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddProblemDetails();
builder.Services.AddDbContext<GatewayDbContext>(o => o.UseSqlServer(
    builder.Configuration.GetConnectionString("DefaultConnection")));
builder.Services.AddScoped<ApiRoutingService>();
builder.Services.AddHttpClient<ApiProxyService>(c => c.Timeout = TimeSpan.FromSeconds(30))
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
    async (string code, HttpContext ctx, ApiRoutingService routes, ApiProxyService proxy) =>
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
    return await proxy.ForwardAsync(ctx, target.Uri, tenant, correlation);
});

app.Run();