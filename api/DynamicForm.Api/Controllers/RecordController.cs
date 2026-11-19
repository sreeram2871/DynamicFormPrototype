using DynamicForm.Api.Data;
using DynamicForm.Api.Dtos;
using DynamicForm.Api.Mapping;
using DynamicForm.Api.Middleware;
using DynamicForm.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DynamicForm.Api.Controllers;

[ApiController]
[Route("api/record")]
public sealed class RecordController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    [HttpGet("/api/form-record")]
    public async Task<ActionResult<FormRecordDto>> Get()
    {
        var tenantId = HttpContext.GetTenantId();
        var record = await db.FormRecords
            .Include(r => r.DynamicFieldValues)
            .FirstOrDefaultAsync(r => r.TenantId == tenantId);

        if (record is null)
            return NotFound();

        var definitions = await GetDefinitions(tenantId);
        return record.ToDto(definitions);
    }

    [HttpPut]
    [HttpPost("/api/form-record/save")]
    public async Task<ActionResult<FormRecordDto>> Put(
        SaveRecordDto dto,
        [FromQuery(Name = "static")] bool isStatic = true)
    {
        var tenantId = HttpContext.GetTenantId();
        var record = await db.FormRecords
            .Include(r => r.DynamicFieldValues)
            .FirstOrDefaultAsync(r => r.TenantId == tenantId);

        if (record is null)
        {
            var nextId = await db.FormRecords.MaxAsync(r => (int?)r.Id) ?? 0;
            record = new FormRecord { Id = nextId + 1, TenantId = tenantId };
            db.FormRecords.Add(record);
        }

        var allDefinitions = await GetDefinitions(tenantId);
        var applicableDefinitions = isStatic
            ? new List<DynamicFieldDefinition>()
            : await GetApplicableDefinitions(tenantId, dto.Category, dto.Priority);

        if (!isStatic)
        {
            var submittedFields = dto.DynamicFields ?? [];
            var missingRequiredFields = applicableDefinitions
                .Where(definition => definition.Required)
                .Where(definition => !submittedFields.Any(field =>
                    field.Label == definition.Label && !string.IsNullOrWhiteSpace(field.Value)))
                .Select(definition => definition.Title)
                .ToList();

            if (missingRequiredFields.Count > 0)
            {
                foreach (var title in missingRequiredFields)
                    ModelState.AddModelError("DynamicFields", $"{title} is required.");

                return ValidationProblem(ModelState);
            }
        }

        dto.ApplyTo(record, tenantId, applicableDefinitions, includeDynamicFields: !isStatic);
        await db.SaveChangesAsync();
        return record.ToDto(allDefinitions);
    }

    private async Task<List<DynamicFieldDefinition>> GetDefinitions(int tenantId) =>
        await db.DynamicFieldDefinitions
            .Where(d => d.TenantId == tenantId)
            .OrderBy(d => d.DisplayOrder)
            .ToListAsync();

    private async Task<List<DynamicFieldDefinition>> GetApplicableDefinitions(
        int tenantId,
        string category,
        string priority)
    {
        var definitionIds = await db.DynamicFieldDependencies
            .Where(dependency =>
                dependency.TenantId == tenantId &&
                dependency.IsActive &&
                ((dependency.ParentFieldKey == "priority" && dependency.TriggerValue == priority) ||
                 (dependency.ParentFieldKey == "category" && dependency.TriggerValue == category)))
            .Select(dependency => dependency.DynamicFieldDefinitionId)
            .Distinct()
            .ToListAsync();

        return await db.DynamicFieldDefinitions
            .Where(definition => definition.TenantId == tenantId && definitionIds.Contains(definition.Id))
            .ToListAsync();
    }
}