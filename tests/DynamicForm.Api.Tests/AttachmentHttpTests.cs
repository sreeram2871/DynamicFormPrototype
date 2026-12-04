using System.Net;
using System.Text;
using System.Text.Json;
using Xunit;

namespace DynamicForm.Api.Tests;

// Explicitly opt in against a disposable, seeded SQL Server database. This test changes
// the current tenant record and removes only its own test attachments.
public sealed class AttachmentHttpTests
{
    [Fact]
    public async Task LiveCombinedSaveRetrieveReplaceRemove()
    {
        var origin = Environment.GetEnvironmentVariable("TR07_GATEWAY_URL");
        var tenant = Environment.GetEnvironmentVariable("TR07_TENANT");
        var otherTenant = Environment.GetEnvironmentVariable("TR07_OTHER_TENANT");
        Assert.False(string.IsNullOrWhiteSpace(origin), "Set TR07_GATEWAY_URL.");
        Assert.False(string.IsNullOrWhiteSpace(tenant), "Set TR07_TENANT to a disposable seeded tenant.");
        Assert.False(string.IsNullOrWhiteSpace(otherTenant), "Set TR07_OTHER_TENANT to a different mapped tenant.");
        Assert.NotEqual(tenant, otherTenant);
        using var client = new HttpClient { BaseAddress = new Uri(origin!.TrimEnd('/') + "/"), Timeout = TimeSpan.FromSeconds(310) };

        async Task<HttpResponseMessage> Send(HttpMethod method, string path, string tenantId, HttpContent? content = null)
        {
            using var request = new HttpRequestMessage(method, "api/gateway/" + path);
            request.Headers.Add("X-Tenant-Id", tenantId);
            request.Content = content;
            return await client.SendAsync(request);
        }

        using var current = await Send(HttpMethod.Get, "GET_FORM_RECORD", tenant!);
        current.EnsureSuccessStatusCode();
        using var record = JsonDocument.Parse(await current.Content.ReadAsStringAsync());
        var payload = record.RootElement.GetRawText();
        var initial = record.RootElement.GetProperty("attachments").EnumerateArray().Select(a => a.GetProperty("id").GetInt32()).ToHashSet();
        Assert.True(initial.Count <= 4, "Leave at least one free attachment slot.");

        async Task<JsonDocument> Save(object operations, byte[]? bytes = null, string? key = null, string name = "tr07-test.txt")
        {
            using var form = new MultipartFormDataContent();
            form.Add(new StringContent(payload, Encoding.UTF8), "payload");
            form.Add(new StringContent(JsonSerializer.Serialize(operations), Encoding.UTF8), "attachmentChanges");
            if (bytes is not null) form.Add(new ByteArrayContent(bytes), $"files[{key}]", name);
            using var response = await Send(HttpMethod.Put, "FORM_SAVE_WITH_FILES?static=true", tenant!, form);
            var body = await response.Content.ReadAsStringAsync();
            Assert.True(response.IsSuccessStatusCode, $"HTTP {(int)response.StatusCode}: {body}");
            return JsonDocument.Parse(body);
        }

        var bytes1 = Encoding.UTF8.GetBytes("TR07 original synthetic bytes");
        using var added = await Save(new { add = new[] { "one" }, replace = Array.Empty<object>(), remove = Array.Empty<int>() }, bytes1, "one");
        var first = Assert.Single(added.RootElement.GetProperty("attachments").EnumerateArray().Where(a => !initial.Contains(a.GetProperty("id").GetInt32()))).GetProperty("id").GetInt32();
        using var view = await Send(HttpMethod.Get, $"FILE_VIEW?attachmentId={first}", tenant!);
        view.EnsureSuccessStatusCode();
        Assert.Equal(bytes1, await view.Content.ReadAsByteArrayAsync());
        using var denied = await Send(HttpMethod.Get, $"FILE_VIEW?attachmentId={first}", otherTenant!);
        Assert.Equal(HttpStatusCode.NotFound, denied.StatusCode);

        var bytes2 = Encoding.UTF8.GetBytes("TR07 replacement synthetic bytes");
        using var replaced = await Save(new { add = Array.Empty<string>(), replace = new[] { new { attachmentId = first, clientId = "two" } }, remove = Array.Empty<int>() }, bytes2, "two");
        var second = Assert.Single(replaced.RootElement.GetProperty("attachments").EnumerateArray().Where(a => !initial.Contains(a.GetProperty("id").GetInt32()))).GetProperty("id").GetInt32();
        using var download = await Send(HttpMethod.Get, $"FILE_DOWNLOAD?attachmentId={second}", tenant!);
        download.EnsureSuccessStatusCode();
        Assert.Equal(bytes2, await download.Content.ReadAsByteArrayAsync());
        using var reload = await Send(HttpMethod.Get, "GET_FORM_RECORD", tenant!);
        reload.EnsureSuccessStatusCode();
        using var restored = JsonDocument.Parse(await reload.Content.ReadAsStringAsync());
        Assert.Contains(restored.RootElement.GetProperty("attachments").EnumerateArray(), a => a.GetProperty("id").GetInt32() == second);
        using var removed = await Save(new { add = Array.Empty<string>(), replace = Array.Empty<object>(), remove = new[] { second } });
        Assert.True(initial.SetEquals(removed.RootElement.GetProperty("attachments").EnumerateArray().Select(a => a.GetProperty("id").GetInt32())));
        using var missing = await Send(HttpMethod.Get, $"FILE_VIEW?attachmentId={second}", tenant!);
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
    }
}
