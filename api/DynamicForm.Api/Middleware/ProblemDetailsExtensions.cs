using Microsoft.AspNetCore.Mvc;

namespace DynamicForm.Api.Middleware;

internal static class ProblemDetailsExtensions
{
    public static ProblemDetails ToProblemDetails(
        this HttpContext context,
        int status,
        string title,
        string detail,
        string code)
    {
        var problem = new ProblemDetails
        {
            Type = $"https://example.invalid/problems/{code.ToLowerInvariant().Replace('_', '-')}",
            Title = title,
            Status = status,
            Detail = detail,
            Instance = context.Request.Path
        };
        problem.Extensions["code"] = code;
        return problem;
    }
}
