using System.Data;
using DynamicForm.Api.Data;
using DynamicForm.Api.Dtos;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DynamicForm.Api.Services;

/// <summary>Owns the SQL transaction across the existing validated Core save and the project strategy.</summary>
public sealed class UnifiedSaveOrchestrator(AppDbContext db, ProjectSaveStrategyRegistry registry,
    ProjectConfigurationService configuration)
{
    public async Task<ActionResult<UnifiedSaveResultDto>> ExecuteAsync(
        int tenantId, UnifiedSaveDto request,
        Func<SaveRecordDto, CancellationToken, Task<ActionResult<FormRecordDto>>> saveCore,
        CancellationToken cancellationToken, AttachmentSubmission? attachments = null)
    {
        if (request.SubmissionId == Guid.Empty || request.ProductData is null ||
            request.ProjectContext is null || request.ProjectData is null)
            return new BadRequestObjectResult(new { code = "INVALID_UNIFIED_SAVE", message = "Core and project payloads are required." });

        var active = await configuration.ResolveAsync(tenantId, cancellationToken);
        if (active is null || !string.Equals(active.ProjectCode, request.ProjectContext.ProjectCode, StringComparison.Ordinal) ||
            active.ContractVersion != request.ProjectContext.ContractVersion)
            return new ObjectResult(new { code = "PROJECT_NOT_ACTIVE", message = "Project does not match the active tenant configuration." }) { StatusCode = 422 };

        if (request.ProjectData.Count > 100 || request.ProjectData.Any(entry =>
            string.IsNullOrWhiteSpace(entry.Key) || entry.Key.Length > 64 ||
            entry.Value is null || entry.Value.Length > 1000))
            return new ObjectResult(new { code = "INVALID_PROJECT_DATA" }) { StatusCode = 422 };

        // Accept only fields declared by the trusted tenant project metadata.
        var allowedFields = active.Extensions
            .SelectMany(extension => (extension.DraftFields ?? []).Select(field => field.Key)
                .Concat(extension.AllowedUpdates ?? []))
            .ToHashSet(StringComparer.Ordinal);
        if (request.ProjectData.Keys.Any(key => !allowedFields.Contains(key)))
            return new ObjectResult(new { code = "PROJECT_FIELD_NOT_ALLOWED" }) { StatusCode = 422 };

        var strategy = registry.Resolve(active.ProjectCode);
        if (strategy is null)
            return new ObjectResult(new { code = "PROJECT_STRATEGY_NOT_FOUND" }) { StatusCode = 422 };

        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        try
        {
            var core = await saveCore(request.ProductData, cancellationToken);
            if (core.Result is not ObjectResult { StatusCode: 200 or 201 } success || success.Value is not FormRecordDto)
            {
                await transaction.RollbackAsync(cancellationToken);
                return core.Result is ObjectResult failure
                    ? new ObjectResult(failure.Value) { StatusCode = failure.StatusCode ?? 422 }
                    : new ObjectResult(new { code = "CORE_SAVE_REJECTED" }) { StatusCode = 422 };
            }

            var record = (FormRecordDto)((ObjectResult)core.Result!).Value!;
            var formId = await db.FormRecords.Where(r => r.TenantId == tenantId)
                .Select(r => r.Id).SingleAsync(cancellationToken);
            if (!await strategy.SaveAsync(db, tenantId, formId, request.ProjectData, cancellationToken))
            {
                await transaction.RollbackAsync(cancellationToken);
                return new ObjectResult(new { code = "PROJECT_SAVE_REJECTED" }) { StatusCode = 422 };
            }
            attachments?.MarkDatabaseAttempted();
            await transaction.CommitAsync(cancellationToken);
            attachments?.Complete();
            return new OkObjectResult(new UnifiedSaveResultDto(true, null, record));
        }
        catch
        {
            // If CommitAsync failed, SQL may have committed despite the connection error.
            // Never treat the outcome as certainly rolled back or delete promoted files.
            if (attachments is not null) attachments.MarkDatabaseAttempted();
            try { await transaction.RollbackAsync(cancellationToken); }
            catch { /* Preserve original failure and uncertain-commit handling. */ }
            throw;
        }
    }
}
