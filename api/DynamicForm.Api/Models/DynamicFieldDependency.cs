namespace DynamicForm.Api.Models;

// A visibility mapping: when ParentFieldKey equals TriggerValue, the referenced
// tenant-owned DynamicFieldDefinition becomes visible.
public sealed class DynamicFieldDependency
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public string ParentFieldKey { get; set; } = string.Empty;
    public string TriggerValue { get; set; } = string.Empty;
    public int DynamicFieldDefinitionId { get; set; }
    public int DisplayOrder { get; set; } = 1;
    public bool IsActive { get; set; } = true;
}