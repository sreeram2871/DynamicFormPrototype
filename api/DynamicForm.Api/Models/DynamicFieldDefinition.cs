namespace DynamicForm.Api.Models;

// One tenant-owned field definition. OptionsJson supports configured select/radio values.
public sealed class DynamicFieldDefinition
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public string Label { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Format { get; set; } = string.Empty;
    public bool Required { get; set; }
    public string? DefaultValue { get; set; }
    public int DisplayOrder { get; set; }
    public string? OptionsJson { get; set; }
}