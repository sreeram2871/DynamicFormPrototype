namespace DynamicForm.Api.Models;

// Initial contract defaults; configurable policy integration belongs to Phase 09.
public static class FileUploadLimits
{
    public const long MaxFileBytes = 50L * 1024 * 1024;
    public const long MaxRequestBytes = 51L * 1024 * 1024;
}
