using DynamicForm.Api.Models;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Options;

namespace DynamicForm.Api.Filters;

public sealed class FileUploadRequestLimitFilter(IOptions<FileStreamingOptions> options) : IResourceFilter
{
    public void OnResourceExecuting(ResourceExecutingContext context)
    {
        var request = context.HttpContext.Request;
        var maximum = options.Value.MaxRequestBytes;
        if (request.ContentLength > maximum)
        {
            context.Result = new ObjectResult(new ProblemDetails { Status = 413, Title = "Upload too large" }) { StatusCode = 413 };
            return;
        }
        var feature = context.HttpContext.Features.Get<IHttpMaxRequestBodySizeFeature>();
        if (feature is null || feature.IsReadOnly)
        {
            context.Result = new ObjectResult(new ProblemDetails { Status = 500, Title = "Upload request limit unavailable" }) { StatusCode = 500 };
            return;
        }
        feature.MaxRequestBodySize = maximum;
    }

    public void OnResourceExecuted(ResourceExecutedContext context) { }
}
