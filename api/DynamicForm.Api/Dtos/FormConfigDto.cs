using System.Text.Json;

namespace DynamicForm.Api.Dtos;

public sealed record FormConfigDto(
    JsonElement Fields,
    List<DynamicFieldDefinitionDto> DynamicFields,
    List<string> ControllingFields,
    JsonElement ComponentDefinitions);
