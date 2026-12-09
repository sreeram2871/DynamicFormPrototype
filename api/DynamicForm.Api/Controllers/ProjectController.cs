using System.Text.Json;
using DynamicForm.Api.Middleware;
using DynamicForm.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace DynamicForm.Api.Controllers;

[ApiController]
[Route("api/v1/project-config")]
public sealed class ProjectController(IConfiguration configuration, IWebHostEnvironment environment) : ControllerBase
{
    /// <summary>Returns active metadata for the existing local prototype tenant header.
    /// This endpoint is development-only and does not establish authentication or authorization.
    /// A tenant without a configured project receives JSON null rather than an error.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        if (!environment.IsDevelopment()) return NotFound();
        var project = await new ProjectConfigurationService(configuration)
            .ResolveAsync(HttpContext.GetTenantId(), cancellationToken);
        return new JsonResult(project, new JsonSerializerOptions(JsonSerializerDefaults.Web)
        {
            DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull
        });
    }
}
