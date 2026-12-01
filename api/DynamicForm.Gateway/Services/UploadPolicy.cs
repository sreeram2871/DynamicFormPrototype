namespace DynamicForm.Gateway.Services;

public sealed class UploadPolicy(IConfiguration configuration)
{
    public long MaxRequestBytes { get; } = configuration.GetValue("FileStreaming:MaxRequestBytes", 53_477_376L);
    public int TimeoutSeconds { get; } = configuration.GetValue("FileStreaming:UploadTimeoutSeconds", 120);
    public bool IsUpload(string code) => code is "FILE_UPLOAD" or "FILE_UPLOAD_RAW";
    public void Validate()
    {
        if (MaxRequestBytes <= 0 || TimeoutSeconds <= 0)
            throw new InvalidOperationException("FileStreaming limits must be positive.");
    }
}
