using DynamicForm.Api.Dtos;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Mapping;

internal static class CategoryMapping
{
    public static CategoryDto ToDto(this Category category) =>
        new(category.Id, category.Name);
}
