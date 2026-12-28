using System.Text.Json;
using DynamicForm.Api.Filters;
using DynamicForm.Api.Services;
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
public sealed class RecordController(AppDbContext db, ILogger<RecordController> logger, IWebHostEnvironment environment) : ControllerBase
{
    /// <summary>
    /// Retrieves the current tenant's form record together with its persisted dynamic
    /// fields, reusable component instances and ordered grid rows. Loads dependent collections before
    /// mapping the response, keeping all values isolated by the owning tenant. Returns
    /// the existing structured not-found response when no record exists and leaves
    /// configuration-driven rendering decisions to the client.
    /// </summary>
    [HttpGet]
    [HttpGet("/api/form-record")]
    [HttpGet("/api/v1/form-records/current")]
    [ProducesResponseType(typeof(FormRecordDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<FormRecordDto>> Get(CancellationToken cancellationToken)
    {
        var tenantId = HttpContext.GetTenantId();
        var record = await db.FormRecords
            .Include(r => r.DynamicFieldValues)
            .Include(r => r.ComponentValues)
            .Include(r => r.Attachments)
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.TenantId == tenantId, cancellationToken);

        if (record is null)
            return NotFound(CreateProblem(StatusCodes.Status404NotFound,
                "Form record not found", "No form record exists for the current tenant.", "FORM_RECORD_NOT_FOUND"));

        var definitions = await GetDefinitions(tenantId, cancellationToken);
        return Ok(record.ToDto(definitions));
    }

    /// <summary>
    /// Validates and saves the current tenant's form record using the submitted base
    /// values and applicable dynamic definitions. Rejects invalid category selections,
    /// conditional rule conflicts and missing mandatory values, including reusable
    /// component and grid fields. Rejects invalid grid metadata and preserves hidden values and omitted optional collections.
    /// Persists validated changes atomically and returns structured problems or the saved record.
    /// </summary>
    [HttpPut]
    [HttpPut("/api/v1/form-records/current")]
    [HttpPost("/api/form-record/save")]
    [Consumes("application/json")]
    [ProducesResponseType(typeof(FormRecordDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(FormRecordDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<FormRecordDto>> Put(
        SaveRecordDto dto,
        [FromQuery(Name = "static")] bool isStatic = true,
        CancellationToken cancellationToken = default)
    {
        return await SaveCoreAsync(dto, isStatic, null, cancellationToken);
    }

    /// <summary>Returns the saved project values only for the tenant's active project.</summary>
    [HttpGet("/api/v1/form-records/current/project")]
    public async Task<IActionResult> GetProjectData(
        [FromServices] ProjectConfigurationService projects, CancellationToken cancellationToken)
    {
        var tenant = HttpContext.GetTenantId();
        var active = await projects.ResolveAsync(tenant, cancellationToken);
        if (active is null) return NotFound();
        var data = await db.ProjectRecordData.AsNoTracking()
            .Where(p => p.TenantId == tenant && p.ProjectCode == active.ProjectCode)
            .Join(db.FormRecords.Where(r => r.TenantId == tenant), p => p.FormRecordId, r => r.Id,
                (p, r) => p.ValuesJson)
            .SingleOrDefaultAsync(cancellationToken);
        return data is null ? NotFound() : Ok(new { projectCode = active.ProjectCode,
            contractVersion = active.ContractVersion,
            values = JsonSerializer.Deserialize<Dictionary<string, string>>(data) });
    }

    /// <summary>TR-09 unified JSON save; existing Core validation is reused inside one SQL transaction.</summary>
    [HttpPost("/api/v1/form-records/current/with-project")]
    [Consumes("application/json")]
    public Task<ActionResult<UnifiedSaveResultDto>> SaveWithProject(
        [FromBody] UnifiedSaveDto request,
        [FromServices] UnifiedSaveOrchestrator orchestrator,
        [FromQuery(Name = "static")] bool isStatic = true,
        CancellationToken cancellationToken = default) =>
        orchestrator.ExecuteAsync(HttpContext.GetTenantId(), request,
            (payload, ct) => SaveCoreAsync(payload, isStatic, null, ct), cancellationToken);

    /// <summary>Single multipart request for Core, project and staged attachments.</summary>
    [HttpPost("/api/v1/form-records/current/with-project-and-files")]
    [Consumes("multipart/form-data")]
    [DisableFormValueModelBinding]
    [RequestSizeLimit(LocalFileStorageService.MaxRequestBytes)]
    public async Task<ActionResult<UnifiedSaveResultDto>> SaveWithProjectAndFiles(
        [FromServices] MultipartRecordReader reader,
        [FromServices] UnifiedSaveOrchestrator orchestrator,
        [FromQuery(Name = "static")] bool isStatic = true,
        CancellationToken cancellationToken = default)
    {
        if (Request.ContentLength > LocalFileStorageService.MaxRequestBytes)
            return StatusCode(413);
        try
        {
            using var submission = await reader.ReadAsync(Request, HttpContext.GetTenantId(), cancellationToken, unified: true);
            if (submission.UnifiedPayload is null || !TryValidateModel(submission.UnifiedPayload))
                return ValidationProblem(ModelState);
            return await orchestrator.ExecuteAsync(HttpContext.GetTenantId(), submission.UnifiedPayload,
                (payload, ct) => SaveCoreAsync(payload, isStatic, submission, ct), cancellationToken, submission);
        }
        catch (FileStreamValidationException ex) { return Problem(statusCode: ex.StatusCode, title: ex.Message); }
        catch (InvalidDataException ex) { return Problem(statusCode: 400, title: ex.Message); }
        catch (JsonException) { return Problem(statusCode: 400, title: "Invalid JSON payload"); }
        catch (AttachmentStorageException ex)
        {
            logger.LogError(ex, "Unified attachment failure for tenant {TenantId}", HttpContext.GetTenantId());
            return Problem(statusCode: 500, title: "Attachment storage failed");
        }
        catch (DbUpdateConcurrencyException) { return Problem(statusCode: 409, title: "Record changed; reload before retrying"); }
        catch (IOException) when (!cancellationToken.IsCancellationRequested) { return Problem(statusCode: 400, title: "Incomplete multipart request"); }
    }

    [HttpPut("/api/v1/form-records/current/with-files")]
    [Consumes("multipart/form-data")]
    [DisableFormValueModelBinding]
    [RequestSizeLimit(LocalFileStorageService.MaxRequestBytes)]
    public async Task<ActionResult<FormRecordDto>> PutWithFiles(
        [FromServices] MultipartRecordReader reader,
        [FromQuery(Name = "static")] bool isStatic = true,
        CancellationToken cancellationToken = default)
    {
        if (Request.ContentLength > LocalFileStorageService.MaxRequestBytes)
            return Problem(statusCode: 413, title: "Request too large");
        try
        {
            using var submission = await reader.ReadAsync(Request, HttpContext.GetTenantId(), cancellationToken);
            if (!TryValidateModel(submission.Payload))
                return ValidationProblem(ModelState);
            // Serialize combined saves to keep attachment counts and ownership consistent.
            // Stage first, then begin the transaction; never hold locks during upload.
            await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, cancellationToken);
            var result = await SaveCoreAsync(submission.Payload, isStatic, submission, cancellationToken);
            if (result.Result is not ObjectResult { StatusCode: 200 or 201 })
                return result; // transaction disposal rolls back; submission disposal cleans new files.
            submission.MarkDatabaseAttempted();
            await transaction.CommitAsync(cancellationToken);
            submission.Complete();
            return result;
        }
        catch (FileStreamValidationException ex) { return Problem(statusCode: ex.StatusCode, title: ex.Message); }
        catch (BadHttpRequestException ex) when (ex.StatusCode is 400 or 413) { return Problem(statusCode: ex.StatusCode, title: "Invalid request"); }
        catch (InvalidDataException ex) { return Problem(statusCode: 400, title: ex.Message); }
        catch (JsonException) { return Problem(statusCode: 400, title: "Invalid JSON payload"); }
        catch (AttachmentStorageException ex)
        {
            logger.LogError(ex, "Attachment storage failure for tenant {TenantId}", HttpContext.GetTenantId());
            return Problem(statusCode: 500, title: "Attachment storage failed");
        }
        catch (DbUpdateConcurrencyException) { return Problem(statusCode: 409, title: "Record changed; reload before retrying"); }
        catch (IOException) when (!cancellationToken.IsCancellationRequested) { return Problem(statusCode: 400, title: "Incomplete multipart request"); }
    }

    private async Task<ActionResult<FormRecordDto>> SaveCoreAsync(
        SaveRecordDto dto, bool isStatic, AttachmentSubmission? submission, CancellationToken cancellationToken)
    {
        var tenantId = HttpContext.GetTenantId();

        if (dto.StudentStatus is not ("Yes" or "No"))
            return UnprocessableEntity(CreateProblem(StatusCodes.Status422UnprocessableEntity,
                "Invalid student status", "StudentStatus must be either 'Yes' or 'No'.", "INVALID_STUDENT_STATUS"));

        var category = dto.CategoryId.HasValue
            ? await db.Categories.FirstOrDefaultAsync(c =>
                c.Id == dto.CategoryId.Value && c.TenantId == tenantId && c.IsActive, cancellationToken)
            : await db.Categories.FirstOrDefaultAsync(c =>
                c.Name == dto.Category && c.TenantId == tenantId && c.IsActive, cancellationToken);

        if (category is null)
            return UnprocessableEntity(CreateProblem(StatusCodes.Status422UnprocessableEntity,
                "Invalid category", "The selected category does not exist for the current tenant.", "CATEGORY_NOT_FOUND"));

        if (dto.CategoryDependentOptionId.HasValue)
        {
            var childBelongsToCategory = await db.CategoryDependentOptions.AnyAsync(option =>
                option.Id == dto.CategoryDependentOptionId.Value &&
                option.TenantId == tenantId &&
                option.ParentCategoryId == category.Id &&
                option.IsActive,
                cancellationToken);

            if (!childBelongsToCategory)
                return UnprocessableEntity(CreateProblem(StatusCodes.Status422UnprocessableEntity,
                    "Invalid dependent option",
                    "The selected dependent option does not belong to the selected parent category.",
                    "DEPENDENT_OPTION_PARENT_MISMATCH"));
        }

        dto = dto with { Category = category.Name, CategoryId = category.Id };

        var record = await db.FormRecords
            .Include(r => r.DynamicFieldValues)
            .Include(r => r.ComponentValues)
            .Include(r => r.Attachments)
            .FirstOrDefaultAsync(r => r.TenantId == tenantId, cancellationToken);

        var isNewRecord = record is null;
        if (record is null)
        {
            var nextId = await db.FormRecords.MaxAsync(r => (int?)r.Id, cancellationToken) ?? 0;
            record = new FormRecord
            {
                Id = nextId + 1,
                TenantId = tenantId
            };
            db.FormRecords.Add(record);
        }

        var allDefinitions = await GetDefinitions(tenantId, cancellationToken);
        List<DynamicFieldDefinition> applicableDefinitions;

        if (isStatic)
        {
            applicableDefinitions = new List<DynamicFieldDefinition>();
        }
        else
        {
            var applicableResult = await GetApplicableDefinitions(tenantId, dto, cancellationToken);
            if (applicableResult.HasConflicts)
                return Conflict(CreateProblem(
                    StatusCodes.Status409Conflict,
                    "Conflicting conditional rules",
                    "Conflicting mandatory rules are configured for one or more fields.",
                    "CONFLICTING_FIELD_RULES"));

            applicableDefinitions = applicableResult.Definitions;
        }

        if (!isStatic)
        {
            var submittedFields = dto.DynamicFields ?? [];
            var applicableLabels = applicableDefinitions.Select(definition => definition.Label)
                .ToHashSet(StringComparer.Ordinal);

            var invalidFields = submittedFields
                .Where(field => !applicableLabels.Contains(field.Label))
                .Select(field => field.Label)
                .Distinct(StringComparer.Ordinal)
                .ToList();

            if (invalidFields.Count > 0)
            {
                var problem = CreateProblem(StatusCodes.Status422UnprocessableEntity,
                    "Fields are not applicable",
                    "One or more submitted fields are not applicable to the current selections.",
                    "FIELD_NOT_APPLICABLE");
                problem.Extensions["fields"] = invalidFields;
                return UnprocessableEntity(problem);
            }

            var invalidOption = submittedFields
                .Where(field => !string.IsNullOrWhiteSpace(field.Value))
                .Select(field => new
                {
                    Field = field,
                    Definition = applicableDefinitions.First(definition => definition.Label == field.Label)
                })
                .FirstOrDefault(item =>
                {
                    if (string.IsNullOrWhiteSpace(item.Definition.OptionsJson))
                        return false;

                    try
                    {
                        var allowedValues = JsonSerializer.Deserialize<List<string>>(item.Definition.OptionsJson);
                        return allowedValues is not null &&
                               !allowedValues.Contains(item.Field.Value!, StringComparer.Ordinal);
                    }
                    catch (JsonException)
                    {
                        return true;
                    }
                });

            if (invalidOption is not null)
            {
                var problem = CreateProblem(StatusCodes.Status422UnprocessableEntity,
                    "Invalid field option",
                    $"'{invalidOption.Field.Value}' is not a configured option for {invalidOption.Definition.Title}.",
                    "INVALID_FIELD_OPTION");
                problem.Extensions["field"] = invalidOption.Field.Label;
                return UnprocessableEntity(problem);
            }

            var missingRequiredFields = applicableDefinitions
                .Where(definition => definition.Required)
                .Where(definition => !submittedFields.Any(field =>
                    field.Label == definition.Label && IsRequiredValuePresent(definition, field.Value)))
                .Select(definition => new { definition.Label, definition.Title })
                .ToList();

            if (missingRequiredFields.Count > 0)
            {
                var errors = missingRequiredFields.ToDictionary(
                    field => field.Label,
                    field => new[] { $"{field.Title} is required for the current selections." });
                var validation = new ValidationProblemDetails(errors)
                {
                    Type = "https://example.invalid/problems/validation",
                    Title = "Validation failed",
                    Status = StatusCodes.Status422UnprocessableEntity,
                    Detail = "Please fill in all mandatory fields before saving.",
                    Instance = HttpContext.Request.Path
                };
                validation.Extensions["code"] = "VALIDATION_FAILED";
                return UnprocessableEntity(validation);
            }
        }

        {
            // Required grid rules also apply when the request omits its grid collection.
            var path = Path.Combine(environment.ContentRootPath, "Config", "form-config.json");
            await using var stream = System.IO.File.OpenRead(path);
            using var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
            var configurationError = GridMetadataValidator.Validate(document.RootElement);
            if (configurationError is not null)
                return Problem(statusCode: StatusCodes.Status500InternalServerError,
                    title: "Invalid form configuration", detail: configurationError);
            var componentErrors = await ComponentPersistence.ValidateAsync(
                document.RootElement, dto.Components, db, tenantId, cancellationToken, record);
            var gridErrors = await GridPersistence.ValidateAsync(document.RootElement, dto.Grids,
                record, db, tenantId, cancellationToken);
            foreach (var (key, messages) in gridErrors)
                componentErrors[key] = messages;
            if (componentErrors.Count > 0)
            {
                var validation = new ValidationProblemDetails(componentErrors)
                {
                    Type = "https://example.invalid/problems/validation",
                    Title = "Component or grid validation failed",
                    Status = StatusCodes.Status422UnprocessableEntity,
                    Detail = "Please correct the component and grid values before saving.",
                    Instance = HttpContext.Request.Path
                };
                validation.Extensions["code"] = "VALIDATION_FAILED";
                return UnprocessableEntity(validation);
            }
        }

        await CoreRecordPersistence.ApplyAndSaveAsync(db, record, dto, tenantId,
            applicableDefinitions, isStatic, submission, cancellationToken);
        logger.LogInformation(
            "Saved form record {FormRecordId} for tenant {TenantId} in {Mode} mode.",
            record.Id, tenantId, isStatic ? "static" : "dynamic");
        var response = record.ToDto(allDefinitions);
        return isNewRecord
            ? Created("/api/v1/form-records/current", response)
            : Ok(response);
    }

    /// <summary>
    /// Checks whether a submitted value satisfies a required dynamic field definition.
    /// Rejects null, empty and whitespace-only values for all field types, and requires
    /// the literal checked value for mandatory checkboxes. Keeps required validation
    /// consistent with the frontend without changing optional fields, conditional
    /// applicability, or the existing database persistence contract.
    /// </summary>
    private static bool IsRequiredValuePresent(DynamicFieldDefinition definition, string? value) =>
        string.Equals(definition.Type, "checkbox", StringComparison.OrdinalIgnoreCase)
            ? string.Equals(value, "true", StringComparison.Ordinal)
            : !string.IsNullOrWhiteSpace(value);

    private async Task<List<DynamicFieldDefinition>> GetDefinitions(
        int tenantId,
        CancellationToken cancellationToken) =>
        await db.DynamicFieldDefinitions
            .Where(d => d.TenantId == tenantId)
            .OrderBy(d => d.DisplayOrder)
            .ToListAsync(cancellationToken);

    private async Task<(List<DynamicFieldDefinition> Definitions, bool HasConflicts)> GetApplicableDefinitions(
        int tenantId,
        SaveRecordDto dto,
        CancellationToken cancellationToken)
    {
        var selectedValues = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["category"] = dto.Category,
            ["priority"] = dto.Priority,
            ["studentStatus"] = dto.StudentStatus
        };

        foreach (var field in dto.DynamicFields ?? [])
        {
            if (!string.IsNullOrWhiteSpace(field.Value))
                selectedValues[field.Label] = field.Value;
        }

        var dependencies = await db.DynamicFieldDependencies.AsNoTracking()
            .Where(dependency => dependency.TenantId == tenantId && dependency.IsActive)
            .ToListAsync(cancellationToken);

        var definitions = await db.DynamicFieldDefinitions.AsNoTracking()
            .Where(definition => definition.TenantId == tenantId)
            .OrderBy(definition => definition.DisplayOrder)
            .ToListAsync(cancellationToken);
        var definitionsById = definitions.ToDictionary(definition => definition.Id);

        // Only static controller fields can activate the first level of rules.
        // A dynamic controller becomes eligible only after its own field is applicable.
        var eligibleParentKeys = new HashSet<string>(
            ["category", "priority", "studentStatus"],
            StringComparer.OrdinalIgnoreCase);
        var processedParentKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var matches = new List<DynamicFieldDependency>();

        while (true)
        {
            var parentKeysToProcess = selectedValues.Keys
                .Where(key => eligibleParentKeys.Contains(key) && !processedParentKeys.Contains(key))
                .ToList();

            if (parentKeysToProcess.Count == 0)
                break;

            foreach (var parentKey in parentKeysToProcess)
            {
                processedParentKeys.Add(parentKey);
                var selectedValue = selectedValues[parentKey];
                var parentMatches = dependencies
                    .Where(dependency =>
                        string.Equals(dependency.ParentFieldKey, parentKey, StringComparison.OrdinalIgnoreCase) &&
                        string.Equals(dependency.TriggerValue, selectedValue, StringComparison.OrdinalIgnoreCase))
                    .ToList();

                matches.AddRange(parentMatches);

                foreach (var dependency in parentMatches)
                {
                    if (definitionsById.TryGetValue(dependency.DynamicFieldDefinitionId, out var definition))
                        eligibleParentKeys.Add(definition.Label);
                }
            }
        }

        var conflictingRules = matches
            .Where(dependency => dependency.RequiredOverride.HasValue)
            .GroupBy(dependency => dependency.DynamicFieldDefinitionId)
            .Any(group => group.Select(dependency => dependency.RequiredOverride).Distinct().Count() > 1);

        if (conflictingRules)
            return ([], true);

        var requiredOverrides = matches
            .Where(dependency => dependency.RequiredOverride.HasValue)
            .GroupBy(dependency => dependency.DynamicFieldDefinitionId)
            .ToDictionary(group => group.Key, group => group.First().RequiredOverride);

        var ids = matches.Select(dependency => dependency.DynamicFieldDefinitionId).ToHashSet();

        var effectiveDefinitions = definitions
            .Where(definition => ids.Contains(definition.Id))
            .Select(definition => new DynamicFieldDefinition
            {
                Id = definition.Id,
                TenantId = definition.TenantId,
                Label = definition.Label,
                Title = definition.Title,
                Type = definition.Type,
                Format = definition.Format,
                Required = requiredOverrides.TryGetValue(definition.Id, out var required)
                    ? required ?? definition.Required
                    : definition.Required,
                DefaultValue = definition.DefaultValue,
                DisplayOrder = definition.DisplayOrder,
                OptionsJson = definition.OptionsJson
            })
            .ToList();

        return (effectiveDefinitions, false);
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
