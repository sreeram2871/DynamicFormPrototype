// A real HTTP fixture for observing incremental forwarding independently of SQL Server.
using System.Net;
using System.Security.Cryptography;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();
app.MapPost("/probe", async (HttpContext context) =>
{
    var buffer = new byte[4096];
    using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
    long total = 0;
    int count;
    while ((count = await context.Request.Body.ReadAsync(buffer.AsMemory(), context.RequestAborted)) > 0)
    {
        if (total == 0)
            Console.WriteLine($"FIRST_BYTES {DateTimeOffset.UtcNow:O} correlation={context.Request.Headers["X-Correlation-ID"]}");
        total += count;
        hash.AppendData(buffer, 0, count);
    }
    Console.WriteLine($"EOF {DateTimeOffset.UtcNow:O} bytes={total}");
    return Results.Json(new { fileSizeBytes = total, sha256 = Convert.ToHexString(hash.GetHashAndReset()) });
});
app.MapPost("/timeout", async (HttpContext context) => { await Task.Delay(TimeSpan.FromMinutes(5), context.RequestAborted); return Results.Ok(); });
app.MapPost("/redirect", () => Results.Redirect("/probe", permanent: false, preserveMethod: true));
app.Run();
