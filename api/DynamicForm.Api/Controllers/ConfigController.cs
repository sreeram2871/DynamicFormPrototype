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

    /// <summary>
    /// Retrieves base form metadata, reusable component definitions and tenant-specific
    /// dynamic field definitions through the existing configuration endpoint.
    /// Supplies an empty component definition object for older configuration files
    /// and rejects malformed component collections and grid metadata explicitly. Preserves the original
    /// controlling fields and response structure while exposing additive component metadata.
    /// </summary>
    [HttpGet]
    [HttpGet("/api/form/config")]
    [HttpGet("/api/v1/form-configurations")]
    [ProducesResponseType(typeof(FormConfigDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<FormConfigDto>> Get(CancellationToken cancellationToken)
    {
        var tenantId = HttpContext.GetTenantId();
        using var document = await ReadFormConfigurationAsync(cancellationToken);
        var root = document.RootElement;
        var gridError = GridMetadataValidator.Validate(root);
        if (gridError is not null)
            return Problem(statusCode: StatusCodes.Status500InternalServerError,
                title: "Invalid form configuration", detail: gridError);

        var fields = root.GetProperty("fields").Clone();
        var controllingFields = ReadControllingFields(root);
        var components = root.TryGetProperty("componentDefinitions", out var componentDefinitions)
            ? componentDefinitions.Clone()
            : JsonSerializer.SerializeToElement(new Dictionary<string, object>());
        if (components.ValueKind != JsonValueKind.Object)
            return Problem(statusCode: StatusCodes.Status500InternalServerError,
                title: "Invalid form configuration", detail: "Component definitions must be an object.");

        var definitions = await db.DynamicFieldDefinitions.AsNoTracking()
            .Where(d => d.TenantId == tenantId)
            .OrderBy(d => d.DisplayOrder)
            .ToListAsync(cancellationToken);
        return new FormConfigDto(
            fields,
            definitions.Select(d => d.ToDto()).ToList(),
            controllingFields,
            components);
    }

    [HttpGet("dependent-fields")]
    [HttpGet("/api/form/dependent-fields")]
    [HttpGet("/api/v1/conditional-field-rules")]
    [ProducesResponseType(typeof(PagedResponseDto<DynamicFieldDefinitionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PagedResponseDto<DynamicFieldDefinitionDto>>> GetDependentFields(
        [FromQuery] string parentFieldKey,
        [FromQuery] string selectedValue,
        [FromQuery] int page = 1,
        [FromQuery] int limit = DefaultPageSize,
        CancellationToken cancellationToken = default)
    {
        if (!TryValidatePaging(page, limit, out var pagingProblem))
            return BadRequest(pagingProblem);

        if (string.IsNullOrWhiteSpace(parentFieldKey) || string.IsNullOrWhiteSpace(selectedValue) ||
            parentFieldKey.Length > 100 || selectedValue.Length > 200)
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Missing dependency parameters",
                "parentFieldKey and selectedValue are required.",
                "DEPENDENCY_PARAMETERS_REQUIRED"));

        var tenantId = HttpContext.GetTenantId();
        using var document = await ReadFormConfigurationAsync(cancellationToken);
        var controllingFields = ReadControllingFields(document.RootElement);
        var normalizedKey = parentFieldKey.Trim().ToLowerInvariant();

        if (!controllingFields.Contains(parentFieldKey.Trim(), StringComparer.OrdinalIgnoreCase))
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Unsupported controlling field",
                $"'{parentFieldKey}' is not a configured controlling field.",
                "INVALID_PARENT_FIELD"));

        var query = from dependency in db.DynamicFieldDependencies.AsNoTracking()
                    join definition in db.DynamicFieldDefinitions.AsNoTracking()
                        on new { dependency.TenantId, Id = dependency.DynamicFieldDefinitionId }
                        equals new { definition.TenantId, definition.Id }
                    where dependency.TenantId == tenantId
                          && dependency.ParentFieldKey == normalizedKey
                          && dependency.TriggerValue == selectedValue
                          && dependency.IsActive
                    select new
                    {
                        Definition = definition,
                        DependencyOrder = dependency.DisplayOrder,
                        dependency.RequiredOverride
                    };

        var total = await query.CountAsync(cancellationToken);
        var matches = await query
            .OrderBy(match => match.DependencyOrder)
            .ThenBy(match => match.Definition.DisplayOrder)
            .ThenBy(match => match.Definition.Label)
            .Skip((page - 1) * limit)
            .Take(limit)
            .ToListAsync(cancellationToken);

        // The database unique index guarantees one mapping per tenant/parent/value/field.
        // The defensive check keeps the API error explicit if the database constraint is absent.
        var conflictingRule = matches
            .GroupBy(match => match.Definition.Id)
            .FirstOrDefault(group => group
                .Where(match => match.RequiredOverride.HasValue)
                .Select(match => match.RequiredOverride!.Value)
                .Distinct()
                .Count() > 1);

        if (conflictingRule is not null)
            return Conflict(CreateProblem(
                StatusCodes.Status409Conflict,
                "Conflicting conditional rules",
                $"Conflicting required rules are configured for field definition {conflictingRule.Key}.",
                "CONFLICTING_FIELD_RULES"));

        var items = matches
            .Select(match => match.Definition.ToDto(
                match.DependencyOrder,
                match.RequiredOverride))
            .ToList();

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
            .Select(value => value.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static bool TryValidatePaging(int page, int limit, out ProblemDetails? problem)
    {
        problem = null;
        if (page >= 1 && page <= 1_000_000 && limit >= 1 && limit <= MaximumPageSize)
            return true;

        problem = new ProblemDetails
        {
            Type = "https://example.invalid/problems/invalid-pagination",
            Title = "Invalid pagination parameters",
            Status = StatusCodes.Status400BadRequest,
            Detail = $"Page must be between 1 and 1,000,000 and limit must be between 1 and {MaximumPageSize}."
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
