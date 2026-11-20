using DynamicForm.Api.Data;
using DynamicForm.Api.Dtos;
using DynamicForm.Api.Middleware;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DynamicForm.Api.Controllers;

[ApiController]
[Route("api/v1/categories")]
public sealed class CategoriesController(AppDbContext db) : ControllerBase
{
    private const int DefaultPageSize = 50;
    private const int MaximumPageSize = 100;

    [HttpGet]
    [ProducesResponseType(typeof(PagedResponseDto<CategoryDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<PagedResponseDto<CategoryDto>>> GetCategories(
        [FromQuery] int page = 1,
        [FromQuery] int limit = DefaultPageSize,
        CancellationToken cancellationToken = default)
    {
        if (!TryValidatePaging(page, limit, out var problem))
            return BadRequest(problem);

        var tenantId = HttpContext.GetTenantId();
        var query = db.Categories.AsNoTracking()
            .Where(category => category.TenantId == tenantId && category.IsActive);

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderBy(category => category.Name)
            .Skip((page - 1) * limit)
            .Take(limit)
            .Select(category => new CategoryDto(category.Id, category.Name))
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponseDto<CategoryDto>(items, page, limit, total));
    }

    [HttpGet("{parentCategoryId:int}/dependent-options")]
    [ProducesResponseType(typeof(PagedResponseDto<DependentOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PagedResponseDto<DependentOptionDto>>> GetDependentOptions(
        int parentCategoryId,
        [FromQuery] int page = 1,
        [FromQuery] int limit = DefaultPageSize,
        CancellationToken cancellationToken = default)
    {
        if (!TryValidatePaging(page, limit, out var problem))
            return BadRequest(problem);

        if (parentCategoryId <= 0)
            return BadRequest(CreateProblem(StatusCodes.Status400BadRequest,
                "Invalid category identifier", "Parent category ID must be a positive integer.", "INVALID_CATEGORY_ID"));

        var tenantId = HttpContext.GetTenantId();
        var parentExists = await db.Categories.AsNoTracking().AnyAsync(
            category => category.Id == parentCategoryId &&
                        category.TenantId == tenantId &&
                        category.IsActive,
            cancellationToken);

        if (!parentExists)
            return NotFound(CreateProblem(StatusCodes.Status404NotFound,
                "Category not found", "The category does not exist for the current tenant.", "CATEGORY_NOT_FOUND"));

        var query = db.CategoryDependentOptions.AsNoTracking()
            .Where(option => option.TenantId == tenantId &&
                             option.ParentCategoryId == parentCategoryId &&
                             option.IsActive);

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderBy(option => option.DisplayOrder)
            .ThenBy(option => option.OptionLabel)
            .Skip((page - 1) * limit)
            .Take(limit)
            .Select(option => new DependentOptionDto(
                option.Id,
                option.ParentCategoryId,
                option.OptionValue,
                option.OptionLabel,
                option.DisplayOrder))
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponseDto<DependentOptionDto>(items, page, limit, total));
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
