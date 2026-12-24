using System.Text.Json;
using DynamicForm.Api.Data;
using DynamicForm.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DynamicForm.Api.Services;

internal static class ProjectRecordWriter
{
    internal static async Task<bool> UpsertAsync(AppDbContext db, int tenantId, int formRecordId,
        string projectCode, IReadOnlyDictionary<string, string> values, CancellationToken cancellationToken)
    {
        if (tenantId < 1 || formRecordId < 1 || values.Count > 100 ||
            values.Any(p => p.Key.Length is < 1 or > 64 || p.Value is null || p.Value.Length > 1000)) return false;
        if (!await db.FormRecords.AnyAsync(r => r.TenantId == tenantId && r.Id == formRecordId, cancellationToken)) return false;
        var row = await db.ProjectRecordData.FirstOrDefaultAsync(r => r.TenantId == tenantId &&
            r.FormRecordId == formRecordId && r.ProjectCode == projectCode, cancellationToken);
        if (row is null)
        {
            row = new ProjectRecordData { TenantId = tenantId, FormRecordId = formRecordId, ProjectCode = projectCode };
            db.ProjectRecordData.Add(row);
        }
        row.ValuesJson = JsonSerializer.Serialize(values);
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}
