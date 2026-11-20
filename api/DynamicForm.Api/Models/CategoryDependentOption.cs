namespace DynamicForm.Api.Models;

public sealed class CategoryDependentOption
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public int ParentCategoryId { get; set; }
    public string OptionValue { get; set; } = string.Empty;
    public string OptionLabel { get; set; } = string.Empty;
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
}
