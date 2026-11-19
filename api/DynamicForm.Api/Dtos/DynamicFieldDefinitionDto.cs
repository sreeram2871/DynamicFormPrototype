namespace DynamicForm.Api.Dtos;

// One field configuration returned by GET /api/config or the dependent-fields endpoint.
public sealed record DynamicFieldDefinitionDto(
    int Id,
    string Label,
    string Title,
    string Type,
    string Format,
    bool Required,
    string? Default,
    List<string>? Options,
    int DisplayOrder);