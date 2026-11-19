namespace DynamicForm.Api.Dtos;

// One entry of GET /api/config's "dynamicFields" array - sourced from DynamicFieldDefinition rows
// instead of form-config.json.
public sealed record DynamicFieldDefinitionDto(
    string Label,
    string Title,
    string Type,
    string Format,
    bool Required,
    string? Default);
