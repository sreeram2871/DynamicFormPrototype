using System.Text.Json;

namespace DynamicForm.Api.Dtos;

// GET /api/config response: "fields" is forwarded as-is from form-config.json (static field
// metadata); "dynamicFields" comes from SQL Server, scoped to the requesting tenant.
public sealed record FormConfigDto(JsonElement Fields, List<DynamicFieldDefinitionDto> DynamicFields);
