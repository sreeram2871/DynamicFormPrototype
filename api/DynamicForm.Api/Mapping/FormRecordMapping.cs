using DynamicForm.Api.Dtos;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Mapping;

internal static class FormRecordMapping
{
    // `definitions` is the tenant's full set of configured dynamic fields (ordered); every
    // definition is represented in the response even if this record has no value for it yet
    // (e.g. a field added after the record was first saved), with `value: null`.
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

    // Static fields are always written. Dynamic fields are only written in dynamic mode
    // (includeExpiry); static-mode saves leave stored dynamic values untouched. Only labels that
    // match one of this tenant's own definitions are applied - an unknown or foreign-tenant label
    // in the request body is ignored rather than trusted.
    public static void ApplyTo(
        this SaveRecordDto dto,
        FormRecord record,
        int tenantId,
        IReadOnlyList<DynamicFieldDefinition> definitions,
        bool includeExpiry)
    {
        record.Name = dto.Name;
        record.Category = dto.Category;
        record.Priority = dto.Priority;

        if (!includeExpiry)
        {
            return;
        }

        foreach (var field in dto.DynamicFields ?? [])
        {
            var definition = definitions.FirstOrDefault(d => d.Label == field.Label);
            if (definition is null)
            {
                continue;
            }

            var value = record.DynamicFieldValues.FirstOrDefault(v => v.DynamicFieldDefinitionId == definition.Id);
            if (value is null)
            {
                value = new DynamicFieldValue { DynamicFieldDefinitionId = definition.Id, TenantId = tenantId };
                record.DynamicFieldValues.Add(value);
            }

            value.Value = field.Value;
        }
    }
}
