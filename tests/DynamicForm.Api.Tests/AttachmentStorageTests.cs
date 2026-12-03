using System.Security.Cryptography;
using DynamicForm.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace DynamicForm.Api.Tests;

public sealed class AttachmentStorageTests : IDisposable
{
    private readonly string root = Path.Combine(Path.GetTempPath(), "tr07-" + Guid.NewGuid().ToString("N"));
    private LocalFileStorageService Storage => new(new TestEnvironment(root), new ConfigurationBuilder().Build(),
        NullLogger<LocalFileStorageService>.Instance);

    [Fact]
    public async Task StagesPromotesAndReadsOriginalBytes()
    {
        var storage = Storage;
        byte[] data = "synthetic attachment"u8.ToArray();
        using var source = new MemoryStream(data);
        var attachment = await storage.StageAsync(source, "../sample.txt", 2, default);
        Assert.Equal("sample.txt", attachment.OriginalFileName);
        Assert.Equal((long)data.Length, attachment.FileSizeBytes);
        Assert.Equal(Convert.ToHexString(SHA256.HashData(data)), attachment.Sha256);
        var staged = storage.Resolve(attachment.RelativePath);
        Assert.True(File.Exists(staged));
        storage.Promote(attachment, 7);
        Assert.False(File.Exists(staged));
        Assert.Equal(7, attachment.FormRecordId);
        Assert.Contains("Tenant_2", attachment.RelativePath);
        Assert.Contains("Record_7", attachment.RelativePath);
        await using (var result = storage.OpenRead(attachment.RelativePath))
        {
            using var output = new MemoryStream();
            await result.CopyToAsync(output);
            Assert.Equal(data, output.ToArray());
        }
        storage.Delete(attachment.RelativePath);
        Assert.False(File.Exists(storage.Resolve(attachment.RelativePath)));
    }

    [Fact]
    public async Task EmptyFileRejectedAndStagingCleaned()
    {
        var storage = Storage;
        using var source = new MemoryStream();
        var error = await Assert.ThrowsAsync<FileStreamValidationException>(() =>
            storage.StageAsync(source, "empty.txt", 2, default));
        Assert.Equal(400, error.StatusCode);
        Assert.Empty(Directory.EnumerateFiles(storage.Resolve(".staging")));
    }

    [Fact]
    public async Task ActiveContentIsNotReturnedAsInlineType()
    {
        using var source = new MemoryStream("<html>test</html>"u8.ToArray());
        var file = await Storage.StageAsync(source, "fake.pdf", 2, default);
        Assert.Equal("application/octet-stream", file.ContentType);
    }

    [Fact]
    public async Task DuplicateNamesHaveDistinctPaths()
    {
        var storage = Storage;
        using var one = new MemoryStream(new byte[] { 1 });
        using var two = new MemoryStream(new byte[] { 2 });
        var a = await storage.StageAsync(one, "same.txt", 2, default);
        var b = await storage.StageAsync(two, "same.txt", 2, default);
        storage.Promote(a, 7);
        storage.Promote(b, 7);
        Assert.NotEqual(a.RelativePath, b.RelativePath);
    }

    [Fact]
    public void RejectsTraversalAndAbsolutePaths()
    {
        Assert.Throws<InvalidDataException>(() => Storage.Resolve("../outside.txt"));
        Assert.Throws<InvalidDataException>(() => Storage.Resolve(Path.GetFullPath(Path.Combine(root, "outside.txt"))));
    }

    [Fact]
    public async Task AbandonedSubmissionDeletesStagedFiles()
    {
        var storage = Storage;
        using var source = new MemoryStream("draft"u8.ToArray());
        var file = await storage.StageAsync(source, "draft.txt", 2, default);
        using (var submission = new AttachmentSubmission(storage))
            submission.Files.Add("draft", file);
        Assert.False(File.Exists(storage.Resolve(file.RelativePath)));
    }

    [Fact]
    public async Task MultipartReaderRejectsMissingFile()
    {
        using var form = new MultipartFormDataContent();
        form.Add(new StringContent("""{"name":"Test","category":"Finance","priority":"High","dynamicFields":[]}"""), "payload");
        form.Add(new StringContent("""{"add":["missing"],"replace":[],"remove":[]}"""), "attachmentChanges");
        var context = new DefaultHttpContext();
        context.Request.ContentType = form.Headers.ContentType!.ToString();
        await using var stream = await form.ReadAsStreamAsync();
        context.Request.Body = stream;
        var reader = new MultipartRecordReader(Storage);
        await Assert.ThrowsAsync<InvalidDataException>(() => reader.ReadAsync(context.Request, 2, default));
    }

    [Fact]
    public async Task MultipartReaderStagesBinaryAndDisposesOnAbandonment()
    {
        using var form = new MultipartFormDataContent();
        form.Add(new StringContent("""{"name":"Test","category":"Finance","priority":"High","dynamicFields":[]}"""), "payload");
        form.Add(new StringContent("""{"add":["one"],"replace":[],"remove":[]}"""), "attachmentChanges");
        form.Add(new ByteArrayContent(new byte[] { 1, 2, 3 }), "files[one]", "sample.bin");
        var context = new DefaultHttpContext();
        context.Request.ContentType = form.Headers.ContentType!.ToString();
        await using var stream = await form.ReadAsStreamAsync();
        context.Request.Body = stream;
        var storage = Storage;
        string path;
        using (var result = await new MultipartRecordReader(storage).ReadAsync(context.Request, 2, default))
        {
            Assert.Equal("Test", result.Payload.Name);
            var file = Assert.Single(result.Files).Value;
            path = storage.Resolve(file.RelativePath);
            Assert.Equal(new byte[] { 1, 2, 3 }, await File.ReadAllBytesAsync(path));
        }
        Assert.False(File.Exists(path));
    }

    public void Dispose()
    {
        if (Directory.Exists(root)) Directory.Delete(root, recursive: true);
    }

    private sealed class TestEnvironment(string path) : IWebHostEnvironment
    {
        public string ApplicationName { get; set; } = "Tests";
        public string EnvironmentName { get; set; } = "Development";
        public string ContentRootPath { get; set; } = path;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string WebRootPath { get; set; } = path;
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
    }
}
