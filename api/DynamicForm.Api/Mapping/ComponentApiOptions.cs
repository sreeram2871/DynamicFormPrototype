using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using DynamicForm.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DynamicForm.Api.Mapping;

internal static class ComponentApiOptions
{
    /// <summary>
    /// Validates a selected component option using the same active tenant-owned data
    /// exposed by supported category endpoints. Resolves metadata path parameters
    /// against the current component instance, rejects missing dependencies and
    /// unsupported mappings, and queries the database directly rather than issuing
    /// HTTP requests. New endpoint types require explicit validation support.
    /// </summary>
    public static async Task<string?> ValidateAsync(
        AppDbContext db, int tenantId, JsonElement field, JsonElement source,
        IReadOnlyDictionary<string, string?> values, string selectedValue,
        CancellationToken cancellationToken)
    {
        const string unsupported = "Unsupported component option API configuration.";
        const string invalid = "Value is not an active configured option for the current tenant and parent.";
        if (field.GetProperty("type").GetString() != "list" ||
            !source.TryGetProperty("method", out var method) || method.GetString() != "GET" ||
            (!source.TryGetProperty("apiCode", out _) && !source.TryGetProperty("url", out _)) ||
            !source.TryGetProperty("responseMapping", out var mapping) ||
            !mapping.TryGetProperty("items", out var items) || items.GetString() != "items" ||
            !mapping.TryGetProperty("value", out var valueMapping) ||
            !mapping.TryGetProperty("label", out var labelMapping) ||
            (source.TryGetProperty("queryParameters", out var query) &&
                (query.ValueKind != JsonValueKind.Object || query.EnumerateObject().Any())))
            return unsupported;

        var dependencies = field.TryGetProperty("dependsOn", out var parents)
            ? parents.EnumerateArray().Select(parent => parent.GetString()!).ToHashSet(StringComparer.Ordinal)
            : new HashSet<string>(StringComparer.Ordinal);
        if (dependencies.Any(key => !values.TryGetValue(key, out var value) || string.IsNullOrWhiteSpace(value)))
            return "Select the required parent option before choosing this value.";

        var path = source.TryGetProperty("apiCode", out var code)
            ? code.GetString() switch
            {
                "GET_CATEGORIES" => "/api/v1/categories",
                "GET_DEPENDENT_OPTIONS" => "/api/v1/categories/{parentCategoryId}/dependent-options",
                _ => string.Empty
            }
            : source.GetProperty("url").GetString() ?? string.Empty;
        if (source.TryGetProperty("pathParameters", out var bindings))
        {
            if (bindings.ValueKind != JsonValueKind.Object)
                return unsupported;
            foreach (var binding in bindings.EnumerateObject())
            {
                var token = "{" + binding.Name + "}";
                var value = binding.Value.GetString();
                if (!path.Contains(token, StringComparison.Ordinal) || string.IsNullOrEmpty(value))
                    return unsupported;
                if (value.StartsWith('$'))
                {
                    var key = value[1..];
                    if (!dependencies.Contains(key) || !values.TryGetValue(key, out value))
                        return unsupported;
                }
                if (string.IsNullOrWhiteSpace(value))
                    return "Select the required parent option before choosing this value.";
                path = path.Replace(token, Uri.EscapeDataString(value), StringComparison.Ordinal);
            }
        }

        var valueKey = valueMapping.GetString();
        var labelKey = labelMapping.GetString();
        if (path == "/api/v1/categories")
        {
            if (valueKey is not ("id" or "name") || labelKey != "name")
                return unsupported;
            var categories = db.Categories.AsNoTracking()
                .Where(category => category.TenantId == tenantId && category.IsActive);
            if (valueKey == "id")
                return TryCanonicalId(selectedValue, out var id) &&
                    await categories.AnyAsync(category => category.Id == id, cancellationToken)
                    ? null : invalid;

            var names = await categories.Select(category => category.Name).ToListAsync(cancellationToken);
            return names.Contains(selectedValue, StringComparer.Ordinal) ? null : invalid;
        }

        var match = Regex.Match(path, @"^/api/v1/categories/([0-9]+)/dependent-options$");
        if (!match.Success || !TryCanonicalId(match.Groups[1].Value, out var parentId) ||
            valueKey is not ("id" or "value" or "label") || labelKey is not ("label" or "value"))
            return unsupported;

        var parentExists = await db.Categories.AsNoTracking().AnyAsync(category =>
            category.TenantId == tenantId && category.Id == parentId && category.IsActive, cancellationToken);
        if (!parentExists)
            return invalid;

        var options = db.CategoryDependentOptions.AsNoTracking().Where(option =>
            option.TenantId == tenantId && option.ParentCategoryId == parentId && option.IsActive);
        if (valueKey == "id")
            return TryCanonicalId(selectedValue, out var optionId) &&
                await options.AnyAsync(option => option.Id == optionId, cancellationToken)
                ? null : invalid;

        var optionValues = await options.Select(option =>
            valueKey == "value" ? option.OptionValue : option.OptionLabel).ToListAsync(cancellationToken);
        return optionValues.Contains(selectedValue, StringComparer.Ordinal) ? null : invalid;
    }

    /// <summary>
    /// Parses a positive numeric option identifier in the canonical representation
    /// returned by the frontend's API option mapper. Rejects signs, whitespace,
    /// leading zeros and values outside the integer range, ensuring a submitted
    /// identifier matches the actual option string instead of accepting alternate
    /// textual representations that the client would discard on reload.
    /// </summary>
    private static bool TryCanonicalId(string value, out int id) =>
        int.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out id) &&
        id > 0 && id.ToString(CultureInfo.InvariantCulture) == value;
}
