namespace DynamicForm.Api.Models;

// One row per saved dynamic field value for a given record (replaces the old
// FormRecord.ExpiryDate/ExpiryTimeUtc columns). Value is the raw string as sent by the client
// (e.g. "2026-11-20", "20:41:00"); null means the field has been cleared.
public sealed class DynamicFieldValue
{
    public int Id { get; set; }

    public int FormRecordId { get; set; }

    public int DynamicFieldDefinitionId { get; set; }

    // Denormalized for defense-in-depth: every dynamic-field query can filter by TenantId
    // directly without relying solely on a join through FormRecords/DynamicFieldDefinitions.
    public int TenantId { get; set; }

    public string? Value { get; set; }
}
