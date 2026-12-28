using System.Data;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using DynamicForm.Api.Models;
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

        // Include attachment operations and staged file metadata in the retry fingerprint.
        // File contents are not hashed: callers must not reuse an ID for different bytes.
        var fingerprint = JsonSerializer.Serialize(new
        {
            request.ProductData, request.ProjectData, request.ProjectContext,
            AttachmentChanges = attachments?.Changes,
            Files = attachments?.Files.OrderBy(f => f.Key)
                .Select(f => new { f.Key, f.Value.OriginalFileName, f.Value.FileSizeBytes, f.Value.ContentType })
                .ToArray()
        });
        var requestHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(fingerprint)));
        bool commitStarted = false;
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        try
        {
            var previous = await db.FormSaveSubmissions.AsNoTracking().SingleOrDefaultAsync(
                r => r.TenantId == tenantId && r.SubmissionId == request.SubmissionId, cancellationToken);
            if (previous is not null)
            {
                if (!string.Equals(previous.RequestHash, requestHash, StringComparison.Ordinal))
                    return new ConflictObjectResult(new { code = "SUBMISSION_ID_REUSED" });
                var saved = JsonSerializer.Deserialize<UnifiedSaveResultDto>(previous.ResponseJson);
                return saved is null
                    ? new ObjectResult(new { code = "INVALID_SAVED_RECEIPT" }) { StatusCode = 500 }
                    : new OkObjectResult(saved);
            }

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
            // Read the project data persisted by the selected strategy, not the unverified request copy.
            // This is inside the same SQL transaction, so the response and retry receipt match the save.
            var persistedJson = await db.ProjectRecordData.AsNoTracking()
                .Where(p => p.TenantId == tenantId && p.FormRecordId == formId &&
                    p.ProjectCode == active.ProjectCode)
                .Select(p => p.ValuesJson)
                .SingleAsync(cancellationToken);
            var persistedProjectData = JsonSerializer.Deserialize<Dictionary<string, string>>(persistedJson)
                ?? throw new JsonException("Saved project data is empty.");
            var result = new UnifiedSaveResultDto(true, null, record, persistedProjectData);
            db.FormSaveSubmissions.Add(new FormSaveSubmission
            {
                TenantId = tenantId,
                SubmissionId = request.SubmissionId,
                RequestHash = requestHash,
                ResponseJson = JsonSerializer.Serialize(result)
            });
            await db.SaveChangesAsync(cancellationToken);
            commitStarted = true;
            attachments?.MarkDatabaseAttempted();
            await transaction.CommitAsync(cancellationToken);
            attachments?.Complete();
            return new OkObjectResult(result);
        }
        catch
        {
            // If CommitAsync failed, SQL may have committed despite the connection error.
            // Never treat the outcome as certainly rolled back or delete promoted files.
            if (commitStarted && attachments is not null) attachments.MarkDatabaseAttempted();
            try { await transaction.RollbackAsync(cancellationToken); }
            catch { /* Preserve original failure and uncertain-commit handling. */ }
            throw;
        }
    }
}
