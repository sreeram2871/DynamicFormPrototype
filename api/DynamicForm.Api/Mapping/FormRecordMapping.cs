using System.Text.Json;
using DynamicForm.Api.Dtos;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Mapping;

internal static class FormRecordMapping
{
    /// <summary>
    /// Maps a tenant-owned form record to the existing response contract, including
    /// base values, configured dynamic field values and independently stored reusable
    /// component instances. Separates standalone values from ordered grid collections
    /// and deserializes each JSON object into its original child keys. Preserves the
    /// existing base and dynamic field response contract independently of rendering.
    /// </summary>
    public static FormRecordDto ToDto(this FormRecord record, IReadOnlyList<DynamicFieldDefinition> definitions) => new(
        record.Name,
        record.Category,
        record.CategoryId,
        record.CategoryDependentOptionId,
        record.StudentStatus,
        record.Priority,
        definitions
            .Select(definition => new DynamicFieldDto(
                definition.Label,
                definition.Type,
                record.DynamicFieldValues.FirstOrDefault(v => v.DynamicFieldDefinitionId == definition.Id)?.Value,
                definition.Format))
            .ToList(),
        record.ComponentValues.Where(value => value.GridKey is null).Select(value => new ComponentValueDto(
            value.ComponentKey, value.InstanceKey,
            JsonSerializer.Deserialize<Dictionary<string, string?>>(value.ValuesJson) ?? new()))
            .ToList(),
        GridPersistence.ToDtos(record))
        {
            Attachments = record.Attachments.OrderBy(a => a.Id)
                .Select(a => new FormAttachmentDto(a.Id, a.OriginalFileName, a.FileSizeBytes, a.ContentType)).ToList()
        };

    // Only applicable fields are updated. Hidden values remain in storage so they can be
    // restored if the user later selects a parent value that makes them visible again.
    public static void ApplyTo(
        this SaveRecordDto dto,
        FormRecord record,
        int tenantId,
        IReadOnlyList<DynamicFieldDefinition> applicableDefinitions,
        bool includeDynamicFields)
    {
        record.Name = dto.Name;
        record.Category = dto.Category;
        record.CategoryId = dto.CategoryId;
        record.CategoryDependentOptionId = dto.CategoryDependentOptionId;
        record.StudentStatus = dto.StudentStatus;
        record.Priority = dto.Priority;

        if (!includeDynamicFields)
            return;

        foreach (var field in dto.DynamicFields ?? [])
        {
            var definition = applicableDefinitions.FirstOrDefault(d =>
                string.Equals(d.Label, field.Label, StringComparison.Ordinal));
            if (definition is null)
                continue;

            var value = record.DynamicFieldValues.FirstOrDefault(v =>
                v.DynamicFieldDefinitionId == definition.Id);

            if (value is null)
            {
                value = new DynamicFieldValue
                {
                    DynamicFieldDefinitionId = definition.Id,
                    TenantId = tenantId
                };
                record.DynamicFieldValues.Add(value);
            }

            value.Value = field.Value;
        }
    }
}
