using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace DynamicForm.Api.Services;

public sealed record ProjectDraftFieldDto(string Key, string DefaultValue, bool Editable);
public sealed record ProjectExtensionDto(string Code, string Type, string Module, string ExportName,
    string Label, string? Event, string? FieldKey, string[]? AllowedUpdates, string? Placement, int? DisplayOrder,
    List<ProjectDraftFieldDto>? DraftFields, string? ActionKey, string[]? Invalidates);
public sealed record ProjectConfigDto(int TenantId, string ProjectCode, string ContainerName,
    string RemoteEntryPath, string Version, int ContractVersion, List<ProjectExtensionDto> Extensions);

/// <summary>Reads only the active project and active extensions for the resolved prototype tenant.
/// Uses parameterized SQL against the additive metadata tables, without modifying existing EF models.
/// </summary>
public sealed class ProjectConfigurationService(IConfiguration configuration)
{
    public async Task<ProjectConfigDto?> ResolveAsync(int tenantId, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(configuration.GetConnectionString("DefaultConnection"));
        await connection.OpenAsync(cancellationToken);
        await using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT p.ProjectCode,p.ContainerName,p.RemoteEntryPath,p.Version,p.ContractVersion,
                   e.ExtensionCode,e.ExtensionType,e.ExposedModule,e.ExportName,e.Label,e.ConfigurationJson
            FROM dbo.ProjectMaster p
            LEFT JOIN dbo.ProjectExtensionMaster e ON e.ProjectId=p.Id AND e.IsActive=1
            WHERE p.TenantId=@tenant AND p.IsActive=1
            ORDER BY e.Id
            """;
        command.Parameters.Add("@tenant", System.Data.SqlDbType.Int).Value = tenantId;
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        ProjectConfigDto? project = null;
        while (await reader.ReadAsync(cancellationToken))
        {
            project ??= new(tenantId, reader.GetString(0), reader.GetString(1), reader.GetString(2),
                reader.GetString(3), reader.GetInt32(4), []);
            if (reader.IsDBNull(5)) continue;
            using var document = JsonDocument.Parse(reader.GetString(10));
            var root = document.RootElement;
            var eventName = root.TryGetProperty("event", out var evt) ? evt.GetString() : null;
            var fieldKey = root.TryGetProperty("fieldKey", out var field) ? field.GetString() : null;
            var allowed = root.TryGetProperty("allowedUpdates", out var updates)
                ? updates.Deserialize<string[]>() : null;
            var placement = root.TryGetProperty("placement", out var location) ? location.GetString() : null;
            int? displayOrder = root.TryGetProperty("displayOrder", out var order) ? order.GetInt32() : null;
            var draftFields = root.TryGetProperty("draftFields", out var fields)
                ? fields.Deserialize<List<ProjectDraftFieldDto>>(new JsonSerializerOptions(JsonSerializerDefaults.Web)) : null;
            var actionKey = root.TryGetProperty("actionKey", out var action) ? action.GetString() : null;
            var invalidates = root.TryGetProperty("invalidates", out var invalidation) ? invalidation.Deserialize<string[]>() : null;
            project.Extensions.Add(new(reader.GetString(5), reader.GetString(6), reader.GetString(7),
                reader.GetString(8), reader.GetString(9), eventName, fieldKey, allowed, placement, displayOrder, draftFields, actionKey, invalidates));
        }
        return project;
    }
}
