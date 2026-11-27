using System.Text.Json;
using System.Text.RegularExpressions;
using DynamicForm.Api.Data;
using DynamicForm.Api.Dtos;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Mapping;

internal static class GridPersistence
{
    /// <summary>
    /// Validates explicitly submitted grids against trusted configuration and existing
    /// tenant-owned component records. Enforces required collections, bounded row
    /// counts, unique identifiers and immutable grid ownership before calling the
    /// shared child value validator. Omitted optional collections remain untouched;
    /// omitted required collections must already contain valid persisted rows.
    /// </summary>
    internal static async Task<Dictionary<string, string[]>> ValidateAsync(
        JsonElement root, List<GridValueDto>? submitted, FormRecord record, AppDbContext db,
        int tenantId, CancellationToken cancellationToken)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        var items = root.GetProperty("fields").EnumerateArray().ToList();
        var configured = items.Where(item => item.GetProperty("type").GetString() == "grid")
            .ToDictionary(item => item.GetProperty("key").GetString()!, StringComparer.Ordinal);
        var reserved = items.Select(item => item.GetProperty("key").GetString()!)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        var seenGrids = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var seenRows = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var grid in submitted ?? [])
        {
            if (grid is null || string.IsNullOrWhiteSpace(grid.GridKey) ||
                grid.GridKey.Length > 100 || !seenGrids.Add(grid.GridKey) ||
                !configured.TryGetValue(grid.GridKey, out var definition) || grid.Rows is null)
            {
                errors["grids"] = ["Unknown, duplicate or invalid grid."];
                continue;
            }

            await ValidateRowsAsync(root, definition, grid, record, reserved, seenRows,
                errors, db, tenantId, cancellationToken);
        }

        foreach (var (key, definition) in configured)
        {
            if (!definition.GetProperty("required").GetBoolean() || seenGrids.Contains(key))
                continue;

            // Validate the effective saved collection for legacy clients that omit grids.
            var existing = ToDtos(record).FirstOrDefault(grid => grid.GridKey == key);
            if (existing is not null)
            {
                var componentKey = definition.GetProperty("componentKey").GetString()!;
                var fields = root.GetProperty("componentDefinitions").GetProperty(componentKey)
                    .GetProperty("fields").EnumerateArray()
                    .Select(field => field.GetProperty("key").GetString()!).ToHashSet(StringComparer.Ordinal);
                existing = existing with { Rows = existing.Rows.Select(row => row with
                {
                    Values = row.Values.Where(pair => fields.Contains(pair.Key))
                        .ToDictionary(pair => pair.Key, pair => pair.Value, StringComparer.Ordinal)
                }).ToList() };
            }
            await ValidateRowsAsync(root, definition, existing ?? new GridValueDto(key, []),
                record, reserved, seenRows, errors, db, tenantId, cancellationToken);
        }
        return errors;
    }

    /// <summary>
    /// Checks the effective rows of one configured grid, including its minimum and
    /// maximum row counts, component definition reference and stable row identifiers.
    /// Rejects collisions with standalone fields or records owned by other grids.
    /// Delegates child validation to the shared component method using a qualified
    /// error path that identifies the grid and individual row.
    /// </summary>
    private static async Task ValidateRowsAsync(JsonElement root, JsonElement definition,
        GridValueDto grid, FormRecord record, HashSet<string> reserved, HashSet<string> seenRows,
        Dictionary<string, string[]> errors, AppDbContext db, int tenantId, CancellationToken cancellationToken)
    {
        if (grid.Rows.Count == 0 && definition.GetProperty("required").GetBoolean())
            errors[grid.GridKey] = ["At least one record is required."];
        if (grid.Rows.Count > 100)
        {
            errors[grid.GridKey] = ["A grid may contain at most 100 records."];
            return;
        }

        var componentKey = definition.GetProperty("componentKey").GetString();
        foreach (var row in grid.Rows)
        {
            if (row is null || string.IsNullOrWhiteSpace(row.RowId) || row.RowId.Length > 100 ||
                !Regex.IsMatch(row.RowId, @"\A[A-Za-z0-9][A-Za-z0-9_-]*\z") ||
                reserved.Contains(row.RowId) || !seenRows.Add(row.RowId) ||
                string.IsNullOrWhiteSpace(row.ComponentKey) || row.ComponentKey != componentKey ||
                row.ComponentKey.Length > 100 || row.Values is null)
            {
                errors[grid.GridKey] = ["Invalid or duplicate grid row."];
                continue;
            }

            var prefix = grid.GridKey + "." + row.RowId;
            var existing = record.ComponentValues.FirstOrDefault(value =>
                string.Equals(value.InstanceKey, row.RowId, StringComparison.OrdinalIgnoreCase));
            if (existing is not null && (existing.GridKey != grid.GridKey ||
                existing.InstanceKey != row.RowId || existing.ComponentKey != row.ComponentKey))
            {
                errors[prefix] = ["Row identifier is already owned by another component or grid."];
                continue;
            }

            await ComponentPersistence.ValidateValuesAsync(root, row.ComponentKey, prefix,
                row.Values, true, errors, db, tenantId, cancellationToken);
        }
    }

    /// <summary>
    /// Applies each explicitly submitted grid as a complete ordered row collection.
    /// Removes only rows missing from that grid, updates matching identifiers and
    /// inserts new records with tenant-consistent ownership. Preserves unsubmitted
    /// grids and stored child keys not included in updates. The caller performs the
    /// single database save after all validation succeeds.
    /// </summary>
    internal static void Apply(FormRecord record, List<GridValueDto>? submitted, AppDbContext db)
    {
        foreach (var grid in submitted ?? [])
        {
            var existing = record.ComponentValues.Where(value => value.GridKey == grid.GridKey)
                .ToDictionary(value => value.InstanceKey, StringComparer.Ordinal);
            var incoming = grid.Rows.Select(row => row.RowId).ToHashSet(StringComparer.Ordinal);
            foreach (var value in existing.Values.Where(value => !incoming.Contains(value.InstanceKey)))
            {
                record.ComponentValues.Remove(value);
                db.FormComponentValues.Remove(value);
            }

            for (var index = 0; index < grid.Rows.Count; index++)
            {
                var row = grid.Rows[index];
                if (!existing.TryGetValue(row.RowId, out var value))
                {
                    value = new FormComponentValue
                    {
                        TenantId = record.TenantId,
                        FormRecordId = record.Id,
                        InstanceKey = row.RowId,
                        ComponentKey = row.ComponentKey,
                        GridKey = grid.GridKey
                    };
                    record.ComponentValues.Add(value);
                }
                value.DisplayOrder = index + 1;
                ComponentPersistence.MergeValues(value, row.ComponentKey, row.Values);
            }
        }
    }

    /// <summary>
    /// Converts persisted grid-owned component records into grouped response objects
    /// without including standalone instances. Orders collections by grid identifier
    /// and their rows by saved display order with a stable identifier tie breaker.
    /// Retains all serialized child values so clients can restore records and
    /// configuration changes do not silently discard hidden information.
    /// </summary>
    internal static List<GridValueDto> ToDtos(FormRecord record) =>
        record.ComponentValues.Where(value => value.GridKey is not null)
            .GroupBy(value => value.GridKey!, StringComparer.Ordinal)
            .OrderBy(group => group.Key, StringComparer.Ordinal)
            .Select(group => new GridValueDto(group.Key, group
                .OrderBy(value => value.DisplayOrder)
                .ThenBy(value => value.InstanceKey, StringComparer.Ordinal)
                .Select(value => new GridRowDto(value.InstanceKey, value.ComponentKey,
                    JsonSerializer.Deserialize<Dictionary<string, string?>>(value.ValuesJson) ?? new()))
                .ToList()))
            .ToList();
}
