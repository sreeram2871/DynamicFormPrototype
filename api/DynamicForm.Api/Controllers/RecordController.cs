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
    public async Task<ActionResult<FormRecordDto>> Get()
    {
        var tenantId = HttpContext.GetTenantId();

        var record = await db.FormRecords
            .Include(r => r.DynamicFieldValues)
            .FirstOrDefaultAsync(r => r.TenantId == tenantId);
        if (record is null)
        {
            return NotFound();
        }

        var definitions = await GetDefinitions(tenantId);
        return record.ToDto(definitions);
    }

    // "static" is a C# keyword, so the query name is mapped explicitly. Missing means static mode.
    [HttpPut]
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
            // Id is assigned manually (see AppDbContext) rather than via SQL identity.
            var nextId = await db.FormRecords.MaxAsync(r => (int?)r.Id) ?? 0;
            record = new FormRecord { Id = nextId + 1, TenantId = tenantId };
            db.FormRecords.Add(record);
        }

        var definitions = await GetDefinitions(tenantId);
        dto.ApplyTo(record, tenantId, definitions, includeExpiry: !isStatic);
        await db.SaveChangesAsync();
        return record.ToDto(definitions);
    }

    private async Task<List<DynamicFieldDefinition>> GetDefinitions(int tenantId) =>
        await db.DynamicFieldDefinitions
            .Where(d => d.TenantId == tenantId)
            .OrderBy(d => d.DisplayOrder)
            .ToListAsync();
}
