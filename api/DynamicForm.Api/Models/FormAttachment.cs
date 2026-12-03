using System.ComponentModel.DataAnnotations;
namespace DynamicForm.Api.Models;
public sealed class FormAttachment
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public int FormRecordId { get; set; }
    [MaxLength(255)] public string OriginalFileName { get; set; } = "";
    [MaxLength(500)] public string RelativePath { get; set; } = "";
    [MaxLength(150)] public string ContentType { get; set; } = "";
    public long FileSizeBytes { get; set; }
    [MaxLength(64)] public string Sha256 { get; set; } = "";
    public DateTime CreatedAt { get; set; }
}
