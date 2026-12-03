namespace DynamicForm.Api.Dtos;

public sealed record DynamicFieldDto(string Label, string Type, string? Value, string Format);

public sealed record FormRecordDto(
    string Name,
    string Category,
    int? CategoryId,
    int? CategoryDependentOptionId,
    string StudentStatus,
    string Priority,
    List<DynamicFieldDto> DynamicFields,
    List<ComponentValueDto> Components,
    List<GridValueDto> Grids)
{
    public List<FormAttachmentDto> Attachments { get; init; } = [];
}
