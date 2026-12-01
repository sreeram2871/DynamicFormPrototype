using System.Security.Cryptography;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Services;

public sealed class FileStreamService : IFileStreamService
{
    /// <summary>
    /// Consumes the caller-owned stream incrementally using a bounded working
    /// buffer, maintaining a running byte count and SHA-256 digest. Rejects empty
    /// streams and content exceeding the initial file limit, without seeking,
    /// storing or interpreting the bytes. Propagates cancellation and read
    /// failures to the caller, leaving the input stream open.
    /// </summary>
    public async Task<FileStreamResult> ValidateAsync(Stream stream, CancellationToken cancellationToken)
    {
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var buffer = new byte[64 * 1024];
        long total = 0;
        int read;
        while ((read = await stream.ReadAsync(buffer.AsMemory(), cancellationToken)) != 0)
        {
            if (read > FileUploadLimits.MaxFileBytes - total)
                throw new FileStreamValidationException(413, "FILE_TOO_LARGE", "The file exceeds the allowed size.");

            total += read;
            hash.AppendData(buffer, 0, read);
        }

        cancellationToken.ThrowIfCancellationRequested();
        if (total == 0)
            throw new FileStreamValidationException(400, "EMPTY_FILE", "The file must not be empty.");

        return new FileStreamResult(total, Convert.ToHexString(hash.GetHashAndReset()));
    }
}
