using DynamicForm.Api.Models;

namespace DynamicForm.Api.Services;

public interface IFileStreamService
{
    // The caller owns the stream; implementations must not dispose or rewind it.
    Task<FileStreamResult> ValidateAsync(Stream stream, CancellationToken cancellationToken);
}
