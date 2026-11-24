namespace DynamicForm.Api.Models;

public sealed class FormComponentValue
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public int FormRecordId { get; set; }
    public string ComponentKey { get; set; } = string.Empty;
    public string InstanceKey { get; set; } = string.Empty;
    public string ValuesJson { get; set; } = "{}";
}
