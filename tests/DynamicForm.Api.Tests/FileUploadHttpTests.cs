using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Xunit;

namespace DynamicForm.Api.Tests;

// Opt-in live tests: set TR06_GATEWAY_URL and TR06_BUSINESS_URL before discovery.
// Run against a disposable seeded database, with both applications already running.
public sealed class FileUploadHttpTests
{
    private static string? Gateway => Environment.GetEnvironmentVariable("TR06_GATEWAY_URL");
    private static string? Business => Environment.GetEnvironmentVariable("TR06_BUSINESS_URL");
    private static string Tenant => Environment.GetEnvironmentVariable("TR06_TENANT") ?? "2";

    public static IEnumerable<object[]> Cases()
    {
        foreach (var url in new[] { Business, Gateway })
        foreach (var mode in new[] { "multipart", "raw" })
            yield return new object[] { url ?? "", mode, url == Gateway && !string.IsNullOrEmpty(Gateway) };
    }

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task LiveUploadPreservesBytes(string origin, string mode, bool gateway)
    {
        // Live suite is opt-in; missing configuration is a failure, not a silent pass.
        Assert.False(string.IsNullOrWhiteSpace(origin), "Set TR06_GATEWAY_URL and TR06_BUSINESS_URL.");
        byte[] bytes = Encoding.UTF8.GetBytes("name,city\r\nSynthetic,東京\n");
        using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(150) };
        using var request = new HttpRequestMessage(HttpMethod.Post, origin.TrimEnd('/') +
            (gateway ? "/api/gateway/" + (mode == "raw" ? "FILE_UPLOAD_RAW" : "FILE_UPLOAD")
                     : "/api/v1/files/upload" + (mode == "raw" ? "/raw" : "")));
        request.Headers.Add("X-Tenant-Id", Tenant);
        request.Content = Content(bytes, mode);
        using var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var root = json.RootElement;
        Assert.True(root.GetProperty("success").GetBoolean());
        Assert.Equal(long.Parse(Tenant), root.GetProperty("tenantId").GetInt64());
        Assert.Equal((long)bytes.Length, root.GetProperty("fileSizeBytes").GetInt64());
        Assert.Equal(Convert.ToHexString(SHA256.HashData(bytes)), root.GetProperty("sha256").GetString());
        Assert.Equal(response.Headers.GetValues("X-Correlation-ID").Single(), root.GetProperty("correlationId").GetString());
    }

    private static HttpContent Content(byte[] bytes, string mode)
    {
        var data = new ByteArrayContent(bytes);
        data.Headers.ContentType = new MediaTypeHeaderValue(mode == "raw" ? "application/octet-stream" : "text/csv");
        if (mode == "raw") return data;
        var form = new MultipartFormDataContent();
        form.Add(data, "file", "sample.csv");
        return form;
    }

    [Theory]
    [InlineData("FILE_UPLOAD_RAW", "application/octet-stream", "", 400)]
    [InlineData("FILE_UPLOAD_RAW", "text/plain", "abc", 415)]
    [InlineData("FILE_UPLOAD", "multipart/form-data", "abc", 400)]
    public async Task LiveGatewayRejectsInvalidUploads(string code, string media, string body, int status)
    {
        Assert.False(string.IsNullOrWhiteSpace(Gateway), "Set TR06_GATEWAY_URL.");
        using var client = new HttpClient();
        using var request = new HttpRequestMessage(HttpMethod.Post, Gateway!.TrimEnd('/') + "/api/gateway/" + code);
        request.Headers.Add("X-Tenant-Id", Tenant);
        request.Content = new ByteArrayContent(Encoding.UTF8.GetBytes(body));
        request.Content.Headers.ContentType = MediaTypeHeaderValue.Parse(media);
        using var response = await client.SendAsync(request);
        Assert.Equal(status, (int)response.StatusCode);
    }
}
