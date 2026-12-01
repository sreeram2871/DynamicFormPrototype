namespace DynamicForm.Api.Dtos;

public sealed record FileUploadResponseDto(
    bool Success,
    string Message,
    int TenantId,
    string? FileName,
    string? ContentType,
    long FileSizeBytes,
    string Sha256,
    string CorrelationId);
