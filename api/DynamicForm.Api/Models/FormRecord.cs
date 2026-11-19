using System.ComponentModel.DataAnnotations;

namespace DynamicForm.Api.Models;

// Static fields live here; dynamic field values live in DynamicFieldValue (see that class for why).
// One row per tenant (TenantId has a unique index) - the single-record-per-tenant rule replaces
// the old single-record-globally rule.
public sealed class FormRecord
{
    public int Id { get; set; }

    public int TenantId { get; set; }

    [Required]
    public string Name { get; set; } = string.Empty;

    [Required]
    public string Category { get; set; } = string.Empty;

    [Required]
    public string Priority { get; set; } = string.Empty;

    public List<DynamicFieldValue> DynamicFieldValues { get; set; } = [];
}
