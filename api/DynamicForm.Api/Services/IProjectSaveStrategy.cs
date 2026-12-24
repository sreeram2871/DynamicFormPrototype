using DynamicForm.Api.Data;

namespace DynamicForm.Api.Services;

/// <summary>Project persistence runs within a caller-owned transaction; implementations must not commit.</summary>
public interface IProjectSaveStrategy
{
    string ProjectCode { get; }
    Task<bool> SaveAsync(AppDbContext db, int tenantId, int formRecordId,
        IReadOnlyDictionary<string, string> values, CancellationToken cancellationToken);
}
