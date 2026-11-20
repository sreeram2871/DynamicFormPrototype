namespace DynamicForm.Api.Models;

public sealed class Category
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public List<CategoryDependentOption> DependentOptions { get; set; } = [];
}
