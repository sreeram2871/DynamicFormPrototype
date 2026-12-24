using System.ComponentModel.DataAnnotations;

namespace DynamicForm.Api.Models;

/// <summary>Tenant-owned project extension data associated with the existing Core record.</summary>
public sealed class ProjectRecordData
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public int FormRecordId { get; set; }
    [Required, MaxLength(64)] public string ProjectCode { get; set; } = string.Empty;
    [Required] public string ValuesJson { get; set; } = "{}";
}
