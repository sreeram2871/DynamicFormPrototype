namespace DynamicForm.Api.Models;

public sealed record FileStreamResult(long FileSizeBytes, string Sha256);
