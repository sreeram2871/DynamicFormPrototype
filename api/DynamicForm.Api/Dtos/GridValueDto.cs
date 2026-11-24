namespace DynamicForm.Api.Dtos;

public sealed record GridRowDto(string RowId, string ComponentKey, Dictionary<string, string?> Values);

public sealed record GridValueDto(string GridKey, List<GridRowDto> Rows);
