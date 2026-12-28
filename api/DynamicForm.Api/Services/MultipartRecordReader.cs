using System.Text.Json;
using DynamicForm.Api.Dtos;
using DynamicForm.Api.Models;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Net.Http.Headers;

namespace DynamicForm.Api.Services;

public sealed class MultipartRecordReader(LocalFileStorageService storage)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private const int MaxJsonBytes = 512 * 1024;

    public async Task<AttachmentSubmission> ReadAsync(HttpRequest request, int tenant, CancellationToken ct, bool unified = false)
    {
        var submission = new AttachmentSubmission(storage);
        try
        {
            if (!MediaTypeHeaderValue.TryParse(request.ContentType, out var type) ||
                !string.Equals(type.MediaType.Value, "multipart/form-data", StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("Expected multipart/form-data.");
            var boundary = HeaderUtilities.RemoveQuotes(type.Boundary).Value;
            if (string.IsNullOrWhiteSpace(boundary) || boundary.Length > 128) throw new InvalidDataException("Invalid boundary.");
            var reader = new MultipartReader(boundary, request.Body);
            var payload = await reader.ReadNextSectionAsync(ct) ?? throw new InvalidDataException("Missing payload.");
            if (unified)
            {
                submission.UnifiedPayload = await ReadJsonAsync<UnifiedSaveDto>(payload, "payload", ct);
                submission.Payload = submission.UnifiedPayload.ProductData;
                if (submission.Payload is null) throw new InvalidDataException("Missing Core payload.");
            }
            else submission.Payload = await ReadJsonAsync<SaveRecordDto>(payload, "payload", ct);
            var changes = await reader.ReadNextSectionAsync(ct) ?? throw new InvalidDataException("Missing attachment changes.");
            submission.Changes = await ReadJsonAsync<AttachmentChanges>(changes, "attachmentChanges", ct);
            var operations = submission.Changes;
            if (operations.Add is null || operations.Replace is null || operations.Remove is null || operations.Replace.Any(x => x is null))
                throw new InvalidDataException("Invalid attachment operations.");
            var expected = operations.Add.Concat(operations.Replace.Select(x => x.ClientId)).ToArray();
            if (expected.Length > LocalFileStorageService.MaxAttachments || operations.Remove.Length > LocalFileStorageService.MaxAttachments ||
                expected.Any(x => string.IsNullOrWhiteSpace(x) || x.Length > 100 || !x.All(c => char.IsAsciiLetterOrDigit(c) || c == '-')) ||
                expected.Distinct(StringComparer.Ordinal).Count() != expected.Length)
                throw new InvalidDataException("Invalid attachment identifiers or count.");
            MultipartSection? section;
            while ((section = await reader.ReadNextSectionAsync(ct)) is not null)
            {
                var disposition = GetDisposition(section);
                var key = HeaderUtilities.RemoveQuotes(disposition.Name).Value ?? "";
                var name = HeaderUtilities.RemoveQuotes(disposition.FileNameStar.HasValue ? disposition.FileNameStar : disposition.FileName).Value;
                if (!key.StartsWith("files[", StringComparison.Ordinal) || !key.EndsWith(']') || string.IsNullOrWhiteSpace(name))
                    throw new InvalidDataException("Invalid file section.");
                var id = key[6..^1];
                if (!expected.Contains(id, StringComparer.Ordinal) || submission.Files.ContainsKey(id))
                    throw new InvalidDataException("Unexpected or duplicate file.");
                submission.Files.Add(id, await storage.StageAsync(section.Body, name, tenant, ct));
            }
            if (submission.Files.Count != expected.Length) throw new InvalidDataException("Missing file section.");
            return submission;
        }
        catch { submission.Dispose(); throw; }
    }

    private static ContentDispositionHeaderValue GetDisposition(MultipartSection section)
    {
        if (!ContentDispositionHeaderValue.TryParse(section.ContentDisposition, out var result) ||
            !string.Equals(result.DispositionType.Value, "form-data", StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("Invalid content disposition.");
        return result;
    }

    private static async Task<T> ReadJsonAsync<T>(MultipartSection section, string expected, CancellationToken ct)
    {
        var disposition = GetDisposition(section);
        if (HeaderUtilities.RemoveQuotes(disposition.Name).Value != expected || disposition.FileName.HasValue || disposition.FileNameStar.HasValue)
            throw new InvalidDataException("Unexpected metadata section.");
        using var memory = new MemoryStream();
        var buffer = new byte[8192];
        int read;
        while ((read = await section.Body.ReadAsync(buffer.AsMemory(), ct)) > 0)
        {
            if (memory.Length + read > MaxJsonBytes) throw new FileStreamValidationException(413, "METADATA_TOO_LARGE", "Metadata too large.");
            memory.Write(buffer, 0, read);
        }
        return JsonSerializer.Deserialize<T>(memory.ToArray(), JsonOptions) ?? throw new InvalidDataException("Missing JSON metadata.");
    }
}
