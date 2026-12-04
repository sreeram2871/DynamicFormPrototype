using DynamicForm.Api.Data;
using DynamicForm.Api.Middleware;
using DynamicForm.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DynamicForm.Api.Controllers;

[ApiController]
[Route("api/v1/attachments")]
public sealed class AttachmentController(AppDbContext db, LocalFileStorageService storage) : ControllerBase
{
    [HttpGet("view")]
    public Task<IActionResult> ViewFile([FromQuery] int attachmentId, CancellationToken ct) => Retrieve(attachmentId, false, ct);
    [HttpGet("download")]
    public Task<IActionResult> Download([FromQuery] int attachmentId, CancellationToken ct) => Retrieve(attachmentId, true, ct);

    private async Task<IActionResult> Retrieve(int id, bool download, CancellationToken ct)
    {
        var tenant = HttpContext.GetTenantId();
        var attachment = await db.FormAttachments.AsNoTracking().SingleOrDefaultAsync(a => a.TenantId == tenant && a.Id == id, ct);
        if (attachment is null) return NotFound();
        Stream stream;
        try { stream = storage.OpenRead(attachment.RelativePath); }
        catch (FileNotFoundException) { return NotFound(); }
        catch (DirectoryNotFoundException) { return NotFound(); }
        catch (InvalidDataException) { return NotFound(); }
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        Response.Headers["Cache-Control"] = "no-store";
        var inline = attachment.ContentType is "application/pdf" or "image/png" or "image/jpeg" or "text/plain";
        return download || !inline
            ? File(stream, "application/octet-stream", attachment.OriginalFileName)
            : File(stream, attachment.ContentType);
    }
}
