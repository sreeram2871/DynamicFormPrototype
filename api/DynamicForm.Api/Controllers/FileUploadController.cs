using DynamicForm.Api.Dtos;
using DynamicForm.Api.Filters;
using DynamicForm.Api.Middleware;
using DynamicForm.Api.Models;
using DynamicForm.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Net.Http.Headers;

namespace DynamicForm.Api.Controllers;

[ApiController]
[Route("api/v1/files")]
[DisableFormValueModelBinding]
[ServiceFilter(typeof(FileUploadRequestLimitFilter))]
public sealed class FileUploadController(IFileStreamService streams) : ControllerBase
{
    /// <summary>
    /// Receives exactly one multipart file section and passes its body directly
    /// to the shared streaming service without invoking form model binding.
    /// Checks the boundary, disposition and filename before reading, then checks
    /// for unexpected additional sections before returning success. Preserves
    /// the existing tenant and correlation context without storing the file.
    /// </summary>
    [HttpPost("upload")]
    [ProducesResponseType(typeof(FileUploadResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status413PayloadTooLarge)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status415UnsupportedMediaType)]
    public async Task<ActionResult<FileUploadResponseDto>> UploadMultipartAsync(CancellationToken cancellationToken)
    {
        if (!MediaTypeHeaderValue.TryParse(Request.ContentType, out var mediaType) ||
            !string.Equals(mediaType.MediaType.Value, "multipart/form-data", StringComparison.OrdinalIgnoreCase))
            return UploadProblem(415, "Unsupported upload encoding", "Use multipart/form-data.", "UNSUPPORTED_UPLOAD_ENCODING");

        var boundary = HeaderUtilities.RemoveQuotes(mediaType.Boundary).Value;
        if (string.IsNullOrWhiteSpace(boundary) || boundary.Length > 128)
            return UploadProblem(400, "Invalid multipart boundary", "A valid multipart boundary is required.", "INVALID_MULTIPART");

        try
        {
            var reader = new MultipartReader(boundary, Request.Body);
            var section = await reader.ReadNextSectionAsync(cancellationToken);
            if (section is null ||
                !ContentDispositionHeaderValue.TryParse(section.ContentDisposition, out var disposition) ||
                !string.Equals(disposition.DispositionType.Value, "form-data", StringComparison.OrdinalIgnoreCase) ||
                !string.Equals(HeaderUtilities.RemoveQuotes(disposition.Name).Value, "file", StringComparison.Ordinal))
                return UploadProblem(400, "Missing file", "Provide one file section named file.", "FILE_REQUIRED");

            var fileName = HeaderUtilities.RemoveQuotes(
                disposition.FileNameStar.HasValue ? disposition.FileNameStar : disposition.FileName).Value;
            if (string.IsNullOrWhiteSpace(fileName))
                return UploadProblem(400, "Missing filename", "The file section requires a filename.", "FILE_REQUIRED");

            var result = await streams.ValidateAsync(section.Body, cancellationToken);
            if (await reader.ReadNextSectionAsync(cancellationToken) is not null)
                return UploadProblem(400, "Unexpected multipart section", "Only one file section is supported.", "INVALID_MULTIPART");

            return Ok(CreateUploadResponse(result, fileName, section.ContentType));
        }
        catch (FileStreamValidationException ex)
        {
            return UploadProblem(ex.StatusCode, ex.Message, ex.Message, ex.Code);
        }
        catch (BadHttpRequestException ex) when (ex.StatusCode is 400 or 413)
        {
            return RequestReadProblem(ex.StatusCode);
        }
        catch (IOException) when (!cancellationToken.IsCancellationRequested)
        {
            return UploadProblem(400, "Invalid multipart request", "The upload is malformed or incomplete.", "INVALID_MULTIPART");
        }
        catch (InvalidDataException) when (!cancellationToken.IsCancellationRequested)
        {
            return UploadProblem(400, "Invalid multipart request", "The upload is malformed or incomplete.", "INVALID_MULTIPART");
        }
    }

    /// <summary>
    /// Receives an opaque binary request body using the octet-stream media type
    /// and delegates byte counting and checksum calculation to the same service
    /// used for multipart uploads. Does not infer a filename or parse the
    /// content, and propagates cancellation while retaining the existing tenant
    /// context and structured validation response.
    /// </summary>
    [HttpPost("upload/raw")]
    [ProducesResponseType(typeof(FileUploadResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status413PayloadTooLarge)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status415UnsupportedMediaType)]
    public async Task<ActionResult<FileUploadResponseDto>> UploadRawAsync(CancellationToken cancellationToken)
    {
        if (!MediaTypeHeaderValue.TryParse(Request.ContentType, out var mediaType) ||
            !string.Equals(mediaType.MediaType.Value, "application/octet-stream", StringComparison.OrdinalIgnoreCase))
            return UploadProblem(415, "Unsupported upload encoding", "Use application/octet-stream.", "UNSUPPORTED_UPLOAD_ENCODING");

        try
        {
            var result = await streams.ValidateAsync(Request.Body, cancellationToken);
            return Ok(CreateUploadResponse(result, null, Request.ContentType));
        }
        catch (FileStreamValidationException ex)
        {
            return UploadProblem(ex.StatusCode, ex.Message, ex.Message, ex.Code);
        }
        catch (BadHttpRequestException ex) when (ex.StatusCode is 400 or 413)
        {
            return RequestReadProblem(ex.StatusCode);
        }
        catch (IOException) when (!cancellationToken.IsCancellationRequested)
        {
            return RequestReadProblem(400);
        }
    }

    private FileUploadResponseDto CreateUploadResponse(DynamicForm.Api.Models.FileStreamResult result, string? fileName, string? contentType) =>
        new(true, "File stream received successfully", HttpContext.GetTenantId(), fileName,
            contentType, result.FileSizeBytes, result.Sha256, HttpContext.TraceIdentifier);

    private ObjectResult RequestReadProblem(int status) => status == 413
        ? UploadProblem(413, "Upload too large", "The request exceeds the allowed size.", "FILE_TOO_LARGE")
        : UploadProblem(400, "Incomplete upload", "The request body could not be read completely.", "INVALID_UPLOAD");

    private ObjectResult UploadProblem(int status, string title, string detail, string code)
    {
        var result = new ObjectResult(HttpContext.ToProblemDetails(status, title, detail, code))
        {
            StatusCode = status
        };
        result.ContentTypes.Add("application/problem+json");
        return result;
    }
}
