using DynamicForm.Api.Models;

namespace DynamicForm.Api.Services;

public interface IFileStreamService
{
    /// <summary>
    /// Consumes readable bytes from the current stream position until EOF and
    /// returns their count and uppercase hexadecimal SHA-256 digest. Supports
    /// non-seekable streams, rejects empty or oversized input, and propagates
    /// cancellation and read failures. The caller retains ownership of the
    /// stream, which must not be disposed or rewound by the implementation.
    /// </summary>
    Task<FileStreamResult> ValidateAsync(Stream stream, CancellationToken cancellationToken);
}
