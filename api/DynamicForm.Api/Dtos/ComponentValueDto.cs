namespace DynamicForm.Api.Dtos;

public sealed record ComponentValueDto(string ComponentKey, string InstanceKey, Dictionary<string, string?> Values);
