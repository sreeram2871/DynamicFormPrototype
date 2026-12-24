using DynamicForm.Api.Data;
using DynamicForm.Api.Dtos;
using DynamicForm.Api.Models;

namespace DynamicForm.Api.Services;

public sealed class AttachmentSubmission(LocalFileStorageService storage) : IDisposable
{
    public SaveRecordDto Payload { get; set; } = null!;
    public UnifiedSaveDto? UnifiedPayload { get; set; }
    public AttachmentChanges Changes { get; set; } = null!;
    public Dictionary<string, FormAttachment> Files { get; } = new(StringComparer.Ordinal);
    private readonly List<string> obsolete = [];
    private bool databaseAttempted;
    private bool committed;

    public void Apply(FormRecord record, AppDbContext db)
    {
        var ids = Changes.Remove.Concat(Changes.Replace.Select(x => x.AttachmentId)).ToArray();
        var owned = record.Attachments.ToDictionary(x => x.Id);
        if (ids.Distinct().Count() != ids.Length || ids.Any(id => !owned.ContainsKey(id)))
            throw new InvalidDataException("Invalid attachment ownership or conflicting operations.");
        if (owned.Count - ids.Length + Files.Count > LocalFileStorageService.MaxAttachments)
            throw new InvalidDataException("Maximum five attachments per record.");
        foreach (var id in ids)
        {
            var existing = owned[id];
            obsolete.Add(existing.RelativePath);
            record.Attachments.Remove(existing);
            db.FormAttachments.Remove(existing);
        }
        foreach (var file in Files.Values)
        {
            storage.Promote(file, record.Id);
            record.Attachments.Add(file);
        }
    }

    // An uncertain database outcome must never cause deletion of possibly committed files.
    public void MarkDatabaseAttempted() => databaseAttempted = true;
    public void Complete()
    {
        committed = true;
        foreach (var path in obsolete) storage.Delete(path);
    }
    public void Dispose()
    {
        if (committed) return;
        if (databaseAttempted)
        {
            storage.ReportUncertainCommit(Files.Values.Select(f => f.RelativePath));
            return;
        }
        foreach (var file in Files.Values) storage.Delete(file.RelativePath);
    }
}
