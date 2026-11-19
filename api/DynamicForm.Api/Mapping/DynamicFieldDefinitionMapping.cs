using DynamicForm.Api.Dtos;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Mapping;

internal static class DynamicFieldDefinitionMapping
{
    public static DynamicFieldDefinitionDto ToDto(this DynamicFieldDefinition definition) =>
        new(definition.Label, definition.Title, definition.Type, definition.Format, definition.Required, definition.DefaultValue);
}
