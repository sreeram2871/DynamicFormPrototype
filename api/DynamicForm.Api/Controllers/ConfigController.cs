using System.Text.Json;
using DynamicForm.Api.Data;
using DynamicForm.Api.Dtos;
using DynamicForm.Api.Mapping;
using DynamicForm.Api.Middleware;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DynamicForm.Api.Controllers;

[ApiController]
[Route("api/config")]
public sealed class ConfigController(IWebHostEnvironment environment, AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<FormConfigDto>> Get()
    {
        var tenantId = HttpContext.GetTenantId();

        // Static field metadata (name/category/priority) still comes from the JSON file; only the
        // dynamic field definitions have moved to SQL Server.
        var path = Path.Combine(environment.ContentRootPath, "Config", "form-config.json");
        await using var stream = System.IO.File.OpenRead(path);
        using var document = await JsonDocument.ParseAsync(stream);
        var fields = document.RootElement.GetProperty("fields").Clone();

        var definitions = await db.DynamicFieldDefinitions
            .Where(d => d.TenantId == tenantId)
            .OrderBy(d => d.DisplayOrder)
            .ToListAsync();

        return new FormConfigDto(fields, definitions.Select(d => d.ToDto()).ToList());
    }
}
