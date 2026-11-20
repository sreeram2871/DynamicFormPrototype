using System.Text.Json;
using DynamicForm.Api.Dtos;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Mapping;

internal static class DynamicFieldDefinitionMapping
{
    public static DynamicFieldDefinitionDto ToDto(
        this DynamicFieldDefinition definition,
        int? displayOrder = null,
        bool? requiredOverride = null)
    {
        List<string>? options = null;
        if (!string.IsNullOrWhiteSpace(definition.OptionsJson))
        {
            try
            {
                options = JsonSerializer.Deserialize<List<string>>(definition.OptionsJson);
            }
            catch (JsonException)
            {
                options = [];
            }
        }

        return new DynamicFieldDefinitionDto(
            definition.Id,
            definition.Label,
            definition.Title,
            definition.Type,
            definition.Format,
            requiredOverride ?? definition.Required,
            definition.DefaultValue,
            options,
            displayOrder ?? definition.DisplayOrder);
    }
}
