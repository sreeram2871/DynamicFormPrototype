using DynamicForm.Api.Data;
namespace DynamicForm.Api.Services;
public sealed class CustomerBProjectSaveStrategy : IProjectSaveStrategy
{
    public string ProjectCode => "Customer_B";
    public Task<bool> SaveAsync(AppDbContext db, int tenantId, int formRecordId,
        IReadOnlyDictionary<string, string> values, CancellationToken cancellationToken) =>
        ProjectRecordWriter.UpsertAsync(db, tenantId, formRecordId, ProjectCode, values, cancellationToken);
}
