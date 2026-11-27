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
        int tenantId, CancellationToken cancellationToken, FormRecord record)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        if (submitted is null)
            return errors;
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

            if (record.ComponentValues.Any(value =>
                string.Equals(value.InstanceKey, component.InstanceKey, StringComparison.OrdinalIgnoreCase) &&
                (value.GridKey is not null || value.InstanceKey != component.InstanceKey)))
            {
                errors[component.InstanceKey] = ["Component identifier is already owned by another instance."];
                continue;
            }

            await ValidateValuesAsync(root, component.ComponentKey, component.InstanceKey,
                component.Values, instance.GetProperty("required").GetBoolean(), errors, db, tenantId, cancellationToken);
        }
        foreach (var (key, instance) in instances)
            if (instance.GetProperty("required").GetBoolean() && !seen.Contains(key))
                errors[key] = ["Required component was not submitted."];
        return errors;
    }

    /// <summary>
    /// Validates a reusable definition's child values for either a standalone instance
    /// or a grid row. Uses the supplied error prefix to identify the owning record,
    /// checks unknown keys, required values, length and configured options, and delegates
    /// supported API option checks to the tenant-aware validator. Does not modify storage.
    /// </summary>
    internal static async Task ValidateValuesAsync(JsonElement root, string componentKey, string prefix,
        Dictionary<string, string?> values, bool required, Dictionary<string, string[]> errors,
        AppDbContext db, int tenantId, CancellationToken cancellationToken)
    {
        var fields = root.GetProperty("componentDefinitions").GetProperty(componentKey)
            .GetProperty("fields").EnumerateArray()
            .ToDictionary(field => field.GetProperty("key").GetString()!, StringComparer.Ordinal);
        foreach (var key in values.Keys)
            if (!fields.ContainsKey(key))
                errors[prefix + "." + key] = ["Unknown component field."];

        var active = required ||
            values.Values.Any(value => !string.IsNullOrWhiteSpace(value));

        foreach (var (key, field) in fields)
        {
            values.TryGetValue(key, out var value);
            var scoped = prefix + "." + key;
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
                    db, tenantId, field, source, values, value, cancellationToken);
                if (error is not null)
                    errors[scoped] = [error];
            }
            else if (field.TryGetProperty("options", out var options) &&
                !options.EnumerateArray().Any(option => option.GetString() == value))
                errors[scoped] = ["Value is not a configured option."];
        }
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
            var existing = record.ComponentValues.FirstOrDefault(value =>
                value.GridKey is null && value.InstanceKey == component.InstanceKey);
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
            MergeValues(existing, component.ComponentKey, component.Values);
        }
    }

    /// <summary>
    /// Merges submitted child values into the existing JSON object shared by standalone
    /// components and grid rows. Retains previously stored keys that are not included
    /// in the current configuration or submission, while replacing explicitly submitted
    /// values. Starts a fresh object when the definition changes, preventing values
    /// from an unrelated component definition from leaking into the new one.
    /// </summary>
    internal static void MergeValues(FormComponentValue existing, string componentKey,
        Dictionary<string, string?> submitted)
    {
        var values = existing.ComponentKey == componentKey
            ? JsonSerializer.Deserialize<Dictionary<string, string?>>(existing.ValuesJson) ?? new()
            : new Dictionary<string, string?>();
        existing.ComponentKey = componentKey;
        foreach (var (key, value) in submitted)
            values[key] = value;
        existing.ValuesJson = JsonSerializer.Serialize(values);
    }
}
