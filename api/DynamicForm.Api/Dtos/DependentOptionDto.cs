namespace DynamicForm.Api.Dtos;

public sealed record DependentOptionDto(
    int Id,
    int ParentCategoryId,
    string Value,
    string Label,
    int DisplayOrder);
