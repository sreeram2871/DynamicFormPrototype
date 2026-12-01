using System.Buffers;
using System.Security.Cryptography;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Services;

public sealed class FileStreamService(Microsoft.Extensions.Options.IOptions<FileStreamingOptions>? options = null, ILogger<FileStreamService>? logger = null) : IFileStreamService
{
    private readonly long maxFileBytes = options?.Value.MaxFileBytes ?? FileUploadLimits.MaxFileBytes;
    private const int BufferSize = 64 * 1024;

    /// <summary>
    /// Consumes a readable caller-owned stream from its current position using
    /// a rented, bounded working buffer. Calculates a running byte count and
    /// SHA-256 digest without seeking or interpreting file content. Rejects
    /// empty and oversized input, propagates cancellation and read failures,
    /// and always clears and returns the rented buffer without closing the stream.
    /// </summary>
    public async Task<FileStreamResult> ValidateAsync(Stream stream, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(stream);
        if (!stream.CanRead)
            throw new ArgumentException("The stream must be readable.", nameof(stream));

        cancellationToken.ThrowIfCancellationRequested();
        var started = System.Diagnostics.Stopwatch.StartNew();
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var buffer = ArrayPool<byte>.Shared.Rent(BufferSize);
        try
        {
            long total = 0;
            while (true)
            {
                cancellationToken.ThrowIfCancellationRequested();
                // Read at most one byte beyond the limit to distinguish exact-limit EOF.
                int requested = (int)Math.Min(BufferSize, maxFileBytes - total + 1);
                int read = await stream.ReadAsync(buffer.AsMemory(0, requested), cancellationToken);
                cancellationToken.ThrowIfCancellationRequested();

                if (read == 0)
                    break;

                if (read > maxFileBytes - total)
                    throw new FileStreamValidationException(413, "FILE_TOO_LARGE", "The file exceeds the allowed size.");

                total += read;
                hash.AppendData(buffer, 0, read);
            }

            if (total == 0)
                throw new FileStreamValidationException(400, "EMPTY_FILE", "The file must not be empty.");

            cancellationToken.ThrowIfCancellationRequested();
            var result = new FileStreamResult(total, Convert.ToHexString(hash.GetHashAndReset()));
            logger?.LogInformation("File stream consumed: {Bytes} bytes in {Elapsed} ms", total, started.ElapsedMilliseconds);
            return result;
        }
        finally
        {
            ArrayPool<byte>.Shared.Return(buffer, clearArray: true);
        }
    }
}
