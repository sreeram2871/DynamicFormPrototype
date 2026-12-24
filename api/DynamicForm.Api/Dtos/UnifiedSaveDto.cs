using System.ComponentModel.DataAnnotations;

namespace DynamicForm.Api.Dtos;

/// <summary>TR-09 unified contract; not yet exposed by a controller until orchestration is implemented.</summary>
public sealed record ProjectSaveContextDto(
    [Required, RegularExpression("^[A-Za-z][A-Za-z0-9_-]{0,63}$")] string ProjectCode,
    [Range(1, 1)] int ContractVersion);

public sealed record UnifiedSaveDto(
    [Required] Guid SubmissionId,
    [Required] SaveRecordDto ProductData,
    Dictionary<string, string>? ProjectData,
    ProjectSaveContextDto? ProjectContext);

public sealed record UnifiedSaveResultDto(
    bool Success,
    string? ErrorCode,
    FormRecordDto? Record);
