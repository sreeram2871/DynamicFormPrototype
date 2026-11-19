namespace DynamicForm.Api.Models;

// One row per dynamic field a tenant has configured (replaces the old form-config.json
// "dynamicFields" section). Label/Type/Format map directly onto the API's dynamicFields
// response shape; Title is the human-readable text the frontend displays.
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

    // Keeps dynamic fields rendering in a stable, predictable order.
    public int DisplayOrder { get; set; }
}
