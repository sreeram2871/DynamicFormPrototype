using System.ComponentModel.DataAnnotations;

namespace DynamicForm.Api.Dtos;

public sealed record SaveDynamicFieldDto(string Label, string? Value);

public sealed record SaveRecordDto(
    [Required] string Name,
    [Required] string Category,
    [Required] string Priority,
    List<SaveDynamicFieldDto>? DynamicFields,
    int? CategoryId = null,
    int? CategoryDependentOptionId = null,
    string StudentStatus = "Yes",
    List<ComponentValueDto>? Components = null,
    List<GridValueDto>? Grids = null);
