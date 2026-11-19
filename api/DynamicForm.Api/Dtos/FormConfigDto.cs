using System.Text.Json;

namespace DynamicForm.Api.Dtos;

// Static field metadata and tenant-specific dynamic field definitions.
public sealed record FormConfigDto(
    JsonElement Fields,
    List<DynamicFieldDefinitionDto> DynamicFields,
    List<string> ControllingFields);