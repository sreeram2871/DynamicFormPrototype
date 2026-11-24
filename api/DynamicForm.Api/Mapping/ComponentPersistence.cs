using System.Text.Json;
using DynamicForm.Api.Data;
using DynamicForm.Api.Dtos;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Mapping;

internal static class ComponentPersistence
{
    /// <summary>
    /// Validates submitted component instances against the trusted server configuration
    /// before any record is saved. Rejects unknown or duplicate instances, unexpected
    /// child keys, missing required values and invalid static or supported API options.
    /// Resolves dependent selections within the same instance and tenant. Optional empty
    /// instances clear stored values; an omitted collection preserves legacy compatibility.
    /// </summary>

    public static async Task<Dictionary<string, string[]>> ValidateAsync(
        JsonElement root, List<ComponentValueDto>? submitted, AppDbContext db,
        int tenantId, CancellationToken cancellationToken)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        if (submitted is null) return errors;
        var instances = root.GetProperty("fields").EnumerateArray()
            .Where(item => item.GetProperty("type").GetString() == "component")
            .ToDictionary(item => item.GetProperty("key").GetString()!, StringComparer.Ordinal);
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var component in submitted)
        {
            if (component is null || string.IsNullOrWhiteSpace(component.InstanceKey) ||
                component.InstanceKey.Length > 100 || !seen.Add(component.InstanceKey) ||
                !instances.TryGetValue(component.InstanceKey, out var instance) ||
                string.IsNullOrWhiteSpace(component.ComponentKey) || component.ComponentKey.Length > 100 ||
                instance.GetProperty("componentKey").GetString() != component.ComponentKey ||
                component.Values is null)
            {
                errors["components"] = ["Unknown, duplicate or invalid component instance."];
                continue;
            }

            var fields = root.GetProperty("componentDefinitions").GetProperty(component.ComponentKey)
                .GetProperty("fields").EnumerateArray()
                .ToDictionary(field => field.GetProperty("key").GetString()!, StringComparer.Ordinal);
            foreach (var key in component.Values.Keys)
                if (!fields.ContainsKey(key))
                    errors[component.InstanceKey + "." + key] = ["Unknown component field."];

            var active = instance.GetProperty("required").GetBoolean() ||
                component.Values.Values.Any(value => !string.IsNullOrWhiteSpace(value));

            foreach (var (key, field) in fields)
            {
                component.Values.TryGetValue(key, out var value);
                var scoped = component.InstanceKey + "." + key;
                if (string.IsNullOrWhiteSpace(value))
                {
                    if (active && field.GetProperty("required").GetBoolean())
                        errors[scoped] = [field.GetProperty("label").GetString() + " is required."];
                    continue;
                }
                if (value.Length > 4000)
                    errors[scoped] = ["Value exceeds 4000 characters."];
                else if (field.TryGetProperty("dataSource", out var source))
                {
                    var error = await ComponentApiOptions.ValidateAsync(
                        db, tenantId, field, source, component.Values, value, cancellationToken);
                    if (error is not null)
                        errors[scoped] = [error];
                }
                else if (field.TryGetProperty("options", out var options) &&
                    !options.EnumerateArray().Any(option => option.GetString() == value))
                    errors[scoped] = ["Value is not a configured option."];
            }
        }
        foreach (var (key, instance) in instances)
            if (instance.GetProperty("required").GetBoolean() && !seen.Contains(key))
                errors[key] = ["Required component was not submitted."];
        return errors;
    }

    /// <summary>
    /// Applies validated component values to the tracked form record without issuing
    /// separate database writes. Updates existing instances, creates new populated ones,
    /// and clears explicitly submitted empty optional instances while preserving omitted
    /// instances and previously stored child keys. The caller saves all changes together
    /// with base and dynamic fields in the same EF Core operation.
    /// </summary>

    public static void Apply(FormRecord record, List<ComponentValueDto>? submitted, AppDbContext db)
    {
        foreach (var component in submitted ?? [])
        {
            var existing = record.ComponentValues.FirstOrDefault(value => value.InstanceKey == component.InstanceKey);
            if (component.Values.Values.All(string.IsNullOrWhiteSpace))
            {
                if (existing is not null)
                {
                    record.ComponentValues.Remove(existing);
                    db.FormComponentValues.Remove(existing);
                }
                continue;
            }
            if (existing is null)
            {
                existing = new FormComponentValue
                {
                    TenantId = record.TenantId,
                    FormRecordId = record.Id,
                    ComponentKey = component.ComponentKey,
                    InstanceKey = component.InstanceKey
                };
                record.ComponentValues.Add(existing);
            }
            var values = existing.ComponentKey == component.ComponentKey
                ? JsonSerializer.Deserialize<Dictionary<string, string?>>(existing.ValuesJson) ?? new()
                : new Dictionary<string, string?>();
            existing.ComponentKey = component.ComponentKey;
            foreach (var (key, value) in component.Values) values[key] = value;
            existing.ValuesJson = JsonSerializer.Serialize(values);
        }
    }
}
