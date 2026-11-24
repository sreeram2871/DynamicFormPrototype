using System.Text.Json;
using System.Text.RegularExpressions;

namespace DynamicForm.Api.Mapping;

internal static class GridMetadataValidator
{
    /// <summary>
    /// Checks trusted form metadata before configuration delivery or record persistence.
    /// Rejects malformed grid identifiers, duplicate form keys, missing reusable
    /// definitions, invalid child declarations and unknown or duplicate grid columns.
    /// Returns a configuration error rather than treating malformed server metadata
    /// as a client submission error. Does not modify metadata or database records.
    /// </summary>
    internal static string? Validate(JsonElement root)
    {
        if (root.ValueKind != JsonValueKind.Object ||
            !root.TryGetProperty("fields", out var fields) || fields.ValueKind != JsonValueKind.Array)
            return "Form fields must be an array.";

        var items = fields.EnumerateArray().ToList();
        var keys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var item in items)
        {
            if (item.ValueKind != JsonValueKind.Object ||
                !TryString(item, "key", out var key) || !keys.Add(key) ||
                !TryString(item, "type", out _))
                return "Invalid or duplicate form field key.";
        }

        foreach (var item in items.Where(item => item.GetProperty("type").GetString() == "grid"))
        {
            var key = item.GetProperty("key").GetString()!;
            if (key.Length > 100 || !Regex.IsMatch(key, @"\A[A-Za-z][A-Za-z0-9_-]*\z") ||
                !TryString(item, "label", out _) ||
                !item.TryGetProperty("required", out var required) ||
                required.ValueKind is not (JsonValueKind.True or JsonValueKind.False) ||
                !TryString(item, "componentKey", out var componentKey) || componentKey.Length > 100 ||
                !root.TryGetProperty("componentDefinitions", out var definitions) ||
                definitions.ValueKind != JsonValueKind.Object ||
                !definitions.TryGetProperty(componentKey, out var definition) ||
                definition.ValueKind != JsonValueKind.Object ||
                !TryString(definition, "type", out _) ||
                !definition.TryGetProperty("fields", out var children) ||
                children.ValueKind != JsonValueKind.Array || children.GetArrayLength() == 0)
                return "Invalid grid component reference or configuration: " + key;

            var childKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var exactKeys = new HashSet<string>(StringComparer.Ordinal);
            foreach (var child in children.EnumerateArray())
            {
                if (child.ValueKind != JsonValueKind.Object ||
                    !TryString(child, "key", out var childKey) || !Regex.IsMatch(childKey, @"\A[A-Za-z][A-Za-z0-9_-]*\z") ||
                    !childKeys.Add(childKey) || !TryString(child, "label", out _) ||
                    !TryString(child, "type", out var type) || type is not ("text" or "list" or "options") ||
                    !child.TryGetProperty("required", out var childRequired) ||
                    childRequired.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
                    return "Invalid grid component field: " + key;
                exactKeys.Add(childKey);
            }
            if (!item.TryGetProperty("columns", out var columns) || columns.ValueKind != JsonValueKind.Array ||
                columns.GetArrayLength() == 0)
                return "Grid columns must be a nonempty array: " + key;

            var seen = new HashSet<string>(StringComparer.Ordinal);
            foreach (var column in columns.EnumerateArray())
            {
                if (column.ValueKind != JsonValueKind.Object ||
                    !TryString(column, "key", out var columnKey) || !exactKeys.Contains(columnKey) ||
                    !seen.Add(columnKey) || !TryString(column, "label", out _))
                    return "Invalid or duplicate grid column: " + key;
            }
        }
        return null;
    }

    /// <summary>
    /// Reads a required nonblank string from a JSON object without throwing
    /// when a property is missing or has an unexpected type. Keeps the metadata
    /// validator's checks consistent across identifiers, labels and references,
    /// while allowing callers to return a precise configuration error for the
    /// surrounding grid or component declaration.
    /// </summary>
    private static bool TryString(JsonElement item, string property, out string value)
    {
        value = string.Empty;
        if (!item.TryGetProperty(property, out var element) || element.ValueKind != JsonValueKind.String)
            return false;
        value = element.GetString() ?? string.Empty;
        return !string.IsNullOrWhiteSpace(value);
    }
}
