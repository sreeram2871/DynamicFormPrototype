using DynamicForm.Api.Data;
using DynamicForm.Api.Dtos;
using DynamicForm.Api.Mapping;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Services;

/// <summary>Applies validated Core values using the caller's DbContext and transaction.</summary>
public static class CoreRecordPersistence
{
    public static async Task ApplyAndSaveAsync(AppDbContext db, FormRecord record, SaveRecordDto dto,
        int tenantId, IReadOnlyCollection<DynamicFieldDefinition> applicableDefinitions,
        bool isStatic, AttachmentSubmission? submission, CancellationToken cancellationToken)
    {
        dto.ApplyTo(record, tenantId, applicableDefinitions.ToList(), includeDynamicFields: !isStatic);
        ComponentPersistence.Apply(record, dto.Components, db);
        GridPersistence.Apply(record, dto.Grids, db);
        submission?.Apply(record, db);
        await db.SaveChangesAsync(cancellationToken);
    }
}
