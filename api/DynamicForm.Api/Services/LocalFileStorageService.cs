using System.Buffers;
using System.Security.Cryptography;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Services;

public sealed class LocalFileStorageService(IWebHostEnvironment environment, IConfiguration configuration, ILogger<LocalFileStorageService> logger)
{
    public const long MaxFileBytes = 50L * 1024 * 1024;
    public const long MaxRequestBytes = 252L * 1024 * 1024;
    public const int MaxAttachments = 5;
    private string Root => Path.GetFullPath(configuration["FileStorage:RootPath"] ?? "DummyUploads", environment.ContentRootPath);

    public string Resolve(string relative)
    {
        if (Path.IsPathRooted(relative)) throw new InvalidDataException("Invalid storage path.");
        var path = Path.GetFullPath(relative, Root);
        if (!path.StartsWith(Root.TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar,
            OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal))
            throw new InvalidDataException("Invalid storage path.");
        // Reject links and junctions within the configured root; keep the root itself
        // under exclusive API-service control.
        for (var entry = path; entry is not null; entry = Path.GetDirectoryName(entry))
        {
            if (System.IO.File.Exists(entry) || Directory.Exists(entry))
                if ((System.IO.File.GetAttributes(entry) & FileAttributes.ReparsePoint) != 0)
                    throw new InvalidDataException("Storage links are not allowed.");
            if (string.Equals(entry, Root, OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal))
                break;
        }
        return path;
    }

    public async Task<FormAttachment> StageAsync(Stream source, string name, int tenant, CancellationToken ct)
    {
        name = Path.GetFileName(name.Replace('\\', '/'));
        if (string.IsNullOrWhiteSpace(name) || name.Length > 255 || name.Any(char.IsControl))
            throw new InvalidDataException("Invalid filename.");
        var relative = Path.Combine(".staging", Guid.NewGuid().ToString("N"));
        var path = Resolve(relative);
        try { Directory.CreateDirectory(Path.GetDirectoryName(path)!); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        { throw new AttachmentStorageException(ex); }
        var buffer = ArrayPool<byte>.Shared.Rent(64 * 1024);
        long count = 0;
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        try
        {
            await using (var destination = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None, 64 * 1024, FileOptions.Asynchronous))
            {
                int read;
                while ((read = await source.ReadAsync(buffer.AsMemory(0, 64 * 1024), ct)) != 0)
                {
                    count += read;
                    if (count > MaxFileBytes) throw new FileStreamValidationException(413, "FILE_TOO_LARGE", "File exceeds 50 MiB.");
                    hash.AppendData(buffer, 0, read);
                    try { await destination.WriteAsync(buffer.AsMemory(0, read), ct); }
                    catch (IOException ex) { throw new AttachmentStorageException(ex); }
                }
                if (count == 0) throw new FileStreamValidationException(400, "EMPTY_FILE", "Empty file.");
            }
            // Only signature-checked passive formats are eligible for inline preview.
            var contentType = await DetectTypeAsync(path, name, ct);
            return new FormAttachment { TenantId = tenant, OriginalFileName = name, RelativePath = relative,
                ContentType = contentType, FileSizeBytes = count, Sha256 = Convert.ToHexString(hash.GetHashAndReset()), CreatedAt = DateTime.UtcNow };
        }
        catch (UnauthorizedAccessException ex) { Delete(relative); throw new AttachmentStorageException(ex); }
        catch { Delete(relative); throw; }
        finally { ArrayPool<byte>.Shared.Return(buffer, clearArray: true); }
    }

    private static async Task<string> DetectTypeAsync(string path, string name, CancellationToken ct)
    {
        var bytes = new byte[8];
        await using var file = System.IO.File.OpenRead(path);
        var length = await file.ReadAtLeastAsync(bytes, bytes.Length, throwIfEndOfStream: false, cancellationToken: ct);
        var ext = Path.GetExtension(name).ToLowerInvariant();
        if (ext == ".pdf" && length >= 5 && bytes.AsSpan(0, 5).SequenceEqual("%PDF-"u8)) return "application/pdf";
        if (ext == ".png" && length >= 8 && bytes.AsSpan().SequenceEqual(new byte[] {137,80,78,71,13,10,26,10})) return "image/png";
        if ((ext is ".jpg" or ".jpeg") && length >= 3 && bytes[0] == 255 && bytes[1] == 216 && bytes[2] == 255) return "image/jpeg";
        if (ext == ".txt") return "text/plain";
        return "application/octet-stream";
    }

    public void Promote(FormAttachment attachment, int recordId)
    {
        var relative = Path.Combine($"Tenant_{attachment.TenantId}", $"Record_{recordId}", Guid.NewGuid().ToString("N") + (attachment.ContentType switch
        {
            "application/pdf" => ".pdf", "image/png" => ".png", "image/jpeg" => ".jpg",
            "text/plain" => ".txt", _ => ".bin"
        }));
        var target = Resolve(relative);
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            System.IO.File.Move(Resolve(attachment.RelativePath), target);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        { throw new AttachmentStorageException(ex); }
        attachment.RelativePath = relative;
        attachment.FormRecordId = recordId;
    }

    public Stream OpenRead(string relative) => new FileStream(Resolve(relative), FileMode.Open, FileAccess.Read, FileShare.Read, 64 * 1024, FileOptions.Asynchronous);

    public void ReportUncertainCommit(IEnumerable<string> paths) =>
        logger.LogWarning("Uncertain attachment commit; reconcile before deleting: {Paths}", string.Join(", ", paths));

    public void Delete(string relative)
    {
        try { System.IO.File.Delete(Resolve(relative)); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidDataException)
        { logger.LogWarning(ex, "Attachment cleanup failed; reconcile storage with database."); }
    }
}
