using System.ComponentModel.DataAnnotations;

namespace DynamicForm.Api.Models;

// Static fields live here; dynamic field values live in DynamicFieldValue.
// One row per tenant. Category remains as a readable legacy/display value while CategoryId
// is the stable relational key used by the cascading dropdown.
public sealed class FormRecord
{
    public int Id { get; set; }
    public int TenantId { get; set; }

    [Required]
    public string Name { get; set; } = string.Empty;

    [Required]
    public string Category { get; set; } = string.Empty;

    public int? CategoryId { get; set; }
    public int? CategoryDependentOptionId { get; set; }

    [Required]
    public string StudentStatus { get; set; } = "Yes";

    [Required]
    public string Priority { get; set; } = string.Empty;

    public List<DynamicFieldValue> DynamicFieldValues { get; set; } = [];
    public List<FormAttachment> Attachments { get; set; } = [];
    public List<FormComponentValue> ComponentValues { get; set; } = [];
}
