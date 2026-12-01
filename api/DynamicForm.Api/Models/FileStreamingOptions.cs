namespace DynamicForm.Api.Models;

public sealed class FileStreamingOptions
{
    public long MaxFileBytes { get; set; } = FileUploadLimits.MaxFileBytes;
    public long MaxRequestBytes { get; set; } = FileUploadLimits.MaxRequestBytes;

    public bool IsValid() => MaxFileBytes > 0 && MaxRequestBytes > MaxFileBytes
        && MaxFileBytes < long.MaxValue;
}
