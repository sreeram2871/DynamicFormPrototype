namespace DynamicForm.Gateway.Services;

public sealed class UploadPolicy(IConfiguration configuration)
{
    public long MaxRequestBytes { get; } = configuration.GetValue("FileStreaming:MaxRequestBytes", 53_477_376L);
    public int TimeoutSeconds { get; } = configuration.GetValue("FileStreaming:UploadTimeoutSeconds", 120);
    public bool IsUpload(string code) => code is "FILE_UPLOAD" or "FILE_UPLOAD_RAW" or "FORM_SAVE_WITH_FILES";
    public long CombinedMaxRequestBytes { get; } = configuration.GetValue("FileStorage:MaxRequestBytes", 264_241_152L);
    public int CombinedTimeoutSeconds { get; } = configuration.GetValue("FileStorage:UploadTimeoutSeconds", 300);
    public long LimitFor(string code) => code == "FORM_SAVE_WITH_FILES" ? CombinedMaxRequestBytes : MaxRequestBytes;
    public int TimeoutFor(string code) => code == "FORM_SAVE_WITH_FILES" ? CombinedTimeoutSeconds : TimeoutSeconds;
    public void Validate()
    {
        if (MaxRequestBytes <= 0 || TimeoutSeconds <= 0 || CombinedMaxRequestBytes <= 0 || CombinedTimeoutSeconds <= 0)
            throw new InvalidOperationException("FileStreaming limits must be positive.");
    }
}
