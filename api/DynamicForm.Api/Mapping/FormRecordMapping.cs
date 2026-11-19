using DynamicForm.Api.Dtos;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Mapping;

internal static class FormRecordMapping
{
    // Return every tenant-owned dynamic value, including currently hidden fields.
    // The frontend needs these values to restore a field if it becomes visible again.
    public static FormRecordDto ToDto(this FormRecord record, IReadOnlyList<DynamicFieldDefinition> definitions) => new(
        record.Name,
        record.Category,
        record.Priority,
        definitions
            .Select(definition => new DynamicFieldDto(
                definition.Label,
                definition.Type,
                record.DynamicFieldValues.FirstOrDefault(v => v.DynamicFieldDefinitionId == definition.Id)?.Value,
                definition.Format))
            .ToList());

    // Only applicable fields are accepted in dynamic mode. Hidden values are left untouched.
    public static void ApplyTo(
        this SaveRecordDto dto,
        FormRecord record,
        int tenantId,
        IReadOnlyList<DynamicFieldDefinition> applicableDefinitions,
        bool includeDynamicFields)
    {
        record.Name = dto.Name;
        record.Category = dto.Category;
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