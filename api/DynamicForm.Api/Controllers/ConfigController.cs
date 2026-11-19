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
        using var document = await ReadFormConfigurationAsync();
        var root = document.RootElement;

        var fields = root.GetProperty("fields").Clone();
        var controllingFields = ReadControllingFields(root);

        var definitions = await db.DynamicFieldDefinitions
            .Where(d => d.TenantId == tenantId)
            .OrderBy(d => d.DisplayOrder)
            .ToListAsync();

        return new FormConfigDto(
            fields,
            definitions.Select(d => d.ToDto()).ToList(),
            controllingFields);
    }

    // Returns the child field definitions for one controlling-field selection.
    // React calls this once for each configured controlling field and merges the results.
    [HttpGet("dependent-fields")]
    public async Task<ActionResult<List<DynamicFieldDefinitionDto>>> GetDependentFields(
        [FromQuery] string parentFieldKey,
        [FromQuery] string selectedValue)
    {
        var tenantId = HttpContext.GetTenantId();
        if (string.IsNullOrWhiteSpace(parentFieldKey) || string.IsNullOrWhiteSpace(selectedValue))
            return BadRequest("parentFieldKey and selectedValue are required.");

        using var document = await ReadFormConfigurationAsync();
        var controllingFields = ReadControllingFields(document.RootElement);
        if (!controllingFields.Contains(parentFieldKey, StringComparer.OrdinalIgnoreCase))
            return BadRequest($"'{parentFieldKey}' is not a configured controlling field.");

        var normalizedKey = parentFieldKey.Trim().ToLowerInvariant();
        var matches = await (
            from dependency in db.DynamicFieldDependencies
            join definition in db.DynamicFieldDefinitions
                on new { dependency.TenantId, Id = dependency.DynamicFieldDefinitionId }
                equals new { definition.TenantId, definition.Id }
            where dependency.TenantId == tenantId
                  && dependency.ParentFieldKey == normalizedKey
                  && dependency.TriggerValue == selectedValue
                  && dependency.IsActive
            orderby dependency.DisplayOrder, definition.DisplayOrder
            select new { Definition = definition, DependencyOrder = dependency.DisplayOrder })
            .ToListAsync();

        var fields = matches
            .GroupBy(x => x.Definition.Id)
            .Select(group => group.First())
            .Select(x => x.Definition.ToDto(x.DependencyOrder))
            .ToList();

        return Ok(fields);
    }

    private async Task<JsonDocument> ReadFormConfigurationAsync()
    {
        var path = Path.Combine(environment.ContentRootPath, "Config", "form-config.json");
        await using var stream = System.IO.File.OpenRead(path);
        return await JsonDocument.ParseAsync(stream);
    }

    private static List<string> ReadControllingFields(JsonElement root)
    {
        if (!root.TryGetProperty("controllingFields", out var property) ||
            property.ValueKind != JsonValueKind.Array)
            return [];

        return property.EnumerateArray()
            .Where(item => item.ValueKind == JsonValueKind.String)
            .Select(item => item.GetString()!)
            .Where(value => !string.IsNullOrWhiteSpace(value))
            .Select(value => value.Trim().ToLowerInvariant())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
    }
}