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
    private const int DefaultPageSize = 50;
    private const int MaximumPageSize = 100;

    [HttpGet]
    [HttpGet("/api/form/config")]
    [HttpGet("/api/v1/form-configurations")]
    [ProducesResponseType(typeof(FormConfigDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<FormConfigDto>> Get(CancellationToken cancellationToken)
    {
        var tenantId = HttpContext.GetTenantId();
        using var document = await ReadFormConfigurationAsync(cancellationToken);
        var root = document.RootElement;
        var fields = root.GetProperty("fields").Clone();
        var controllingFields = ReadControllingFields(root);

        var definitions = await db.DynamicFieldDefinitions.AsNoTracking()
            .Where(d => d.TenantId == tenantId)
            .OrderBy(d => d.DisplayOrder)
            .ToListAsync(cancellationToken);
        var categories = await db.Categories.AsNoTracking()
            .Where(category => category.TenantId == tenantId && category.IsActive)
            .OrderBy(category => category.Name)
            .Select(category => new CategoryDto(category.Id, category.Name))
            .ToListAsync(cancellationToken);

        return new FormConfigDto(
            fields,
            definitions.Select(d => d.ToDto()).ToList(),
            controllingFields,
            categories);
    }

    [HttpGet("dependent-fields")]
    [HttpGet("/api/form/dependent-fields")]
    [HttpGet("/api/v1/conditional-field-rules")]
    [ProducesResponseType(typeof(PagedResponseDto<DynamicFieldDefinitionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponseDto<DynamicFieldDefinitionDto>>> GetDependentFields(
        [FromQuery] string parentFieldKey,
        [FromQuery] string selectedValue,
        [FromQuery] int page = 1,
        [FromQuery] int limit = DefaultPageSize,
        CancellationToken cancellationToken = default)
    {
        if (!TryValidatePaging(page, limit, out var pagingProblem))
            return BadRequest(pagingProblem);

        if (string.IsNullOrWhiteSpace(parentFieldKey) || string.IsNullOrWhiteSpace(selectedValue))
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Missing dependency parameters",
                "parentFieldKey and selectedValue are required.",
                "DEPENDENCY_PARAMETERS_REQUIRED"));

        var tenantId = HttpContext.GetTenantId();
        using var document = await ReadFormConfigurationAsync(cancellationToken);
        var controllingFields = ReadControllingFields(document.RootElement);
        var normalizedKey = parentFieldKey.Trim().ToLowerInvariant();

        if (!controllingFields.Contains(normalizedKey, StringComparer.OrdinalIgnoreCase))
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Unsupported controlling field",
                $"'{parentFieldKey}' is not a configured controlling field.",
                "INVALID_PARENT_FIELD"));

        var matches = await (
            from dependency in db.DynamicFieldDependencies.AsNoTracking()
            join definition in db.DynamicFieldDefinitions.AsNoTracking()
                on new { dependency.TenantId, Id = dependency.DynamicFieldDefinitionId }
                equals new { definition.TenantId, definition.Id }
            where dependency.TenantId == tenantId
                  && dependency.ParentFieldKey == normalizedKey
                  && dependency.TriggerValue == selectedValue
                  && dependency.IsActive
            orderby dependency.DisplayOrder, definition.DisplayOrder
            select new
            {
                Definition = definition,
                DependencyOrder = dependency.DisplayOrder,
                dependency.RequiredOverride
            })
            .ToListAsync(cancellationToken);

        var allFields = matches
            .GroupBy(x => x.Definition.Id)
            .Select(group =>
            {
                var requiredOverrides = group
                    .Where(x => x.RequiredOverride.HasValue)
                    .Select(x => x.RequiredOverride!.Value)
                    .Distinct()
                    .ToList();

                // Conflicting rules are configuration errors; fail predictably instead of
                // choosing an arbitrary required status based on row order.
                if (requiredOverrides.Count > 1)
                    throw new InvalidOperationException(
                        $"Conflicting required rules exist for field definition {group.Key}.");

                var first = group.First();
                return first.Definition.ToDto(first.DependencyOrder,
                    requiredOverrides.Count == 1 ? requiredOverrides[0] : null);
            })
            .OrderBy(field => field.DisplayOrder)
            .ThenBy(field => field.Label)
            .ToList();

        var total = allFields.Count;
        var items = allFields.Skip((page - 1) * limit).Take(limit).ToList();
        return Ok(new PagedResponseDto<DynamicFieldDefinitionDto>(items, page, limit, total));
    }

    private async Task<JsonDocument> ReadFormConfigurationAsync(CancellationToken cancellationToken)
    {
        var path = Path.Combine(environment.ContentRootPath, "Config", "form-config.json");
        await using var stream = System.IO.File.OpenRead(path);
        return await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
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

    private static bool TryValidatePaging(int page, int limit, out ProblemDetails? problem)
    {
        problem = null;
        if (page >= 1 && limit >= 1 && limit <= MaximumPageSize)
            return true;

        problem = new ProblemDetails
        {
            Type = "https://example.invalid/problems/invalid-pagination",
            Title = "Invalid pagination parameters",
            Status = StatusCodes.Status400BadRequest,
            Detail = $"Page must be at least 1 and limit must be between 1 and {MaximumPageSize}."
        };
        problem.Extensions["code"] = "INVALID_PAGINATION";
        return false;
    }

    private ProblemDetails CreateProblem(int status, string title, string detail, string code)
    {
        var problem = new ProblemDetails
        {
            Type = $"https://example.invalid/problems/{code.ToLowerInvariant().Replace('_', '-')}",
            Title = title,
            Status = status,
            Detail = detail,
            Instance = HttpContext.Request.Path
        };
        problem.Extensions["code"] = code;
        return problem;
    }
}
