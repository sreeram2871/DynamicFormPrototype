namespace DynamicForm.Api.Dtos;

public sealed record PagedResponseDto<T>(
    IReadOnlyList<T> Items,
    int Page,
    int Limit,
    int Total);
