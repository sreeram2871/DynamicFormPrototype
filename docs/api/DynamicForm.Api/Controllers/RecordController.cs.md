# RecordController.cs

Source: [RecordController.cs](../../../../api/DynamicForm.Api/Controllers/RecordController.cs). Baseline: `ea7dfdf1360ba775c8b63854729f23277d4283ea`.

## 1. Overview
Retrieves and saves the current tenant form aggregate including static fields, applicable dynamic fields, standalone components and grid rows. Public sealed ControllerBase with ApiController, route api/record, primary constructor AppDbContext db, ILogger<RecordController> logger, IWebHostEnvironment environment.

## 2. Dependencies and consumers
System.Text.Json; EF Core; Data, Dtos, Mapping, Middleware and Models; ASP.NET Core MVC/hosting/logging. Uses GetTenantId, FormRecordMapping, GridMetadataValidator, ComponentPersistence and GridPersistence. Gateway GET_FORM_RECORD and FORM_SAVE target versioned current-record route. React submits SaveRecordDto-compatible JSON and static flag. See [mapping docs](../Mapping/README.md), [SaveRecordDto](../Dtos/SaveRecordDto.cs.md) and [context](../Data/AppDbContext.cs.md).

## 3. Detailed source breakdown
### Get(CancellationToken cancellationToken)
Public async Task<ActionResult<FormRecordDto>>. GET /api/record, /api/form-record, /api/v1/form-records/current. Advertises 200/404. Resolve tenant, load FormRecords.Include(DynamicFieldValues).Include(ComponentValues).AsNoTracking().FirstOrDefaultAsync by TenantId. Missing returns 404 FORM_RECORD_NOT_FOUND with title "Form record not found", detail "No form record exists for the current tenant." Otherwise GetDefinitions(tenantId), map record.ToDto(definitions), return Ok. Response includes all supplied definitions, not just visible fields, plus standalone/grid projections.

### Put(SaveRecordDto dto, [FromQuery(Name = "static")] bool isStatic = true, CancellationToken cancellationToken = default)
Public async Task<ActionResult<FormRecordDto>>. PUT /api/record and /api/v1/form-records/current; POST /api/form-record/save. Consumes application/json. Advertises 200, 201, 400, 409, 422. Explicit metadata error 500 also possible. Automatic model validation occurs before action; see startup behavior. No request or response contract change.

#### A. Static selection validation
Resolve tenant. StudentStatus must be literal Yes or No, else 422 INVALID_STUDENT_STATUS. Resolve active tenant category by CategoryId if present, otherwise Category name. An invalid supplied ID does not fall back to name. Missing category returns 422 CATEGORY_NOT_FOUND. If child ID provided, AnyAsync requires same tenant, active child, matching selected parent and ID, otherwise 422 DEPENDENT_OPTION_PARENT_MISMATCH. Canonicalize immutable request record with dto with { Category = category.Name, CategoryId = category.Id }. No mutation of original DTO properties.

#### B. Load or create tracked record
Include both dynamic/component collections, FirstOrDefaultAsync by tenant; no AsNoTracking in save path. isNewRecord captures absence. If absent, query global max nullable Id or zero, create FormRecord with Id=nextId+1 and TenantId, add to DbSet. This is tracked only until SaveChangesAsync. Get all tenant definitions for eventual response.

#### C. Resolve mode and applicability
If isStatic, applicableDefinitions is new empty List<DynamicFieldDefinition>. Otherwise await GetApplicableDefinitions; conflict returns 409 CONFLICTING_FIELD_RULES with title "Conflicting conditional rules" and detail "Conflicting mandatory rules are configured for one or more fields." Use effective definitions.

#### D. Dynamic validation (only nonstatic)
- submittedFields = dto.DynamicFields ?? []; build ordinal set of applicable labels.
- Collect distinct ordinal labels not applicable. If any, return 422 FIELD_NOT_APPLICABLE; extension fields contains offending labels.
- For first nonblank submitted value whose definition has OptionsJson: parse List<string>; nonnull list must contain submitted value ordinally. Blank OptionsJson or JSON null is not restrictive. JsonException marks invalid. Return 422 INVALID_FIELD_OPTION with field extension containing label and detail naming submitted value/title. First invalid option wins.
- Collect required effective definitions without any submitted field of exact label satisfying IsRequiredValuePresent. Build field-label error dictionary and ValidationProblemDetails with Type https://example.invalid/problems/validation, title "Validation failed", Status 422, detail "Please fill in all mandatory fields before saving.", Instance request path, code VALIDATION_FAILED. Return UnprocessableEntity.
- Hidden, omitted and nonapplicable stored values are not removed by these validations; static mode skips entire dynamic branch.

#### E. Component and grid validation (both modes)
Explicit lexical block owns config stream and document. Read Config/form-config.json from ContentRootPath via await using stream and using parsed document, forwarding cancellation. GridMetadataValidator.Validate; invalid returns Problem 500, title "Invalid form configuration", detail validator error. Await ComponentPersistence.ValidateAsync(root, dto.Components, db, tenantId, cancellationToken, record), then GridPersistence.ValidateAsync(root, dto.Grids, record, db, tenantId, cancellationToken). Copy grid errors into componentErrors by dictionary key assignment (grid overwrites matching key). If errors exist, return ValidationProblemDetails 422 with same validation Type, title "Component or grid validation failed", detail "Please correct the component and grid values before saving.", Instance request path, VALIDATION_FAILED code. Required grid validation also runs when collection omitted; standalone null list behaves differently. Block disposes document/stream before apply.

#### F. Apply and save
Call dto.ApplyTo(record, tenantId, applicableDefinitions, includeDynamicFields: !isStatic), then ComponentPersistence.Apply, then GridPersistence.Apply. Await single db.SaveChangesAsync(cancellationToken). Log structured message with record.Id, tenantId and static/dynamic mode. Map record.ToDto(allDefinitions) after save; new record returns Created("/api/v1/form-records/current", response) 201, existing returns Ok 200. No explicit transaction wrapper, separate save per helper or automatic retry introduced here; EF handles SaveChanges transactional behavior. Validation failures above return before SaveChanges.

### IsRequiredValuePresent(DynamicFieldDefinition definition, string? value)
Private static bool expression-bodied. If Type equals checkbox OrdinalIgnoreCase, require value exactly "true" Ordinal; else require nonblank. Does not parse dates/numbers or normalize boolean tokens.

### GetDefinitions(int tenantId, CancellationToken cancellationToken)
Private async Task<List<DynamicFieldDefinition>> expression-bodied; filter DynamicFieldDefinitions by tenant, order DisplayOrder, ToListAsync. Tracking remains enabled by default; not the same as ConfigController.AsNoTracking.

### GetApplicableDefinitions(int tenantId, SaveRecordDto dto, CancellationToken cancellationToken)
Private async Task<(List<DynamicFieldDefinition> Definitions, bool HasConflicts)>.
1. Initialize selectedValues dictionary OrdinalIgnoreCase with category, priority, studentStatus. For each submitted dynamic field with nonblank value, assign selectedValues[field.Label] = field.Value (later assignment can replace earlier key).
2. Load active tenant dependencies AsNoTracking, then tenant definitions AsNoTracking ordered DisplayOrder. Build dictionary by definition ID.
3. Initialize eligibleParentKeys OrdinalIgnoreCase with category, priority, studentStatus only; processedParentKeys empty case-insensitive set; matches list.
4. While true: materialize selected keys that are eligible and not processed; break when none. For each, add to processed set, read selected value, collect dependencies matching parent key and trigger value via OrdinalIgnoreCase; append matches; for every matched dependency whose definition exists, add definition.Label to eligible parents. Subsequent iterations permit nested dynamic controllers only after activation. Processed set avoids repeatedly traversing cycles.
5. Filter explicit RequiredOverride values, group by definition ID; any distinct count >1 returns ([], true). This includes matching rules across parent selections, unlike page-local config endpoint.
6. Build override dictionary from first explicit override per ID; collect matched definition IDs. Filter ordered definitions and project new DynamicFieldDefinition copying Id, TenantId, Label, Title, Type, Format, DefaultValue, DisplayOrder, OptionsJson; Required uses explicit override if present else base. No mutation to tracked metadata. Return (effectiveDefinitions, false). Save applicability does not read JSON controllingFields here; initial eligible static keys are hardcoded. Dependency DisplayOrder does not replace definition order in this projection.

### CreateProblem(int status, string title, string detail, string code)
Private instance ProblemDetails. Type URL uses lower-invariant code with underscores to hyphens; copies title/status/detail, request path Instance, original Extensions["code"]. Caller attaches field/fields extension when needed and selects action result.

### Error contract summary
| Status | Code or case |
|---|---|
| 400 | Middleware tenant/model binding validation (before action) |
| 404 | FORM_RECORD_NOT_FOUND on GET |
| 409 | CONFLICTING_FIELD_RULES |
| 422 | INVALID_STUDENT_STATUS, CATEGORY_NOT_FOUND, DEPENDENT_OPTION_PARENT_MISMATCH |
| 422 | FIELD_NOT_APPLICABLE, INVALID_FIELD_OPTION, VALIDATION_FAILED |
| 500 | Invalid trusted grid metadata (Problem result); other unhandled failures use global behavior |
| 200/201 | Successful save, existing/new respectively |

### Save flow
```mermaid
flowchart TD
 A[Bind DTO and resolve tenant] --> B[Student/category/child checks]
 B --> C[Load or add tracked record]
 C --> D[Resolve mode and applicable definitions]
 D --> E[Dynamic validation when applicable]
 E --> F[Metadata and component/grid validation]
 F --> G[Apply static/dynamic values]
 G --> H[Apply standalone components]
 H --> I[Apply grids]
 I --> J[SaveChangesAsync]
 J --> K[Log and map response]
 K --> L[200 or 201]
```
Every existing validation early return remains unchanged.


## 4. Refactoring changes
Two formatting-only changes: expand the existing FormRecord initializer to one assignment per line; expand the grid-error foreach into two lines. No statements, braces around the foreach, validation sequence, query, error code, response or save call changed.

## 5. Edge cases and gotchas
Max+1 allocation can race on concurrent creation; no fix introduced. Dynamic label collision with a static dictionary key or repeated dynamic label can affect selectedValues in existing implementation. Required checkbox demands exact lowercase true. Save checks explicit required overrides globally across matched rules, not merely first page. Definition and rule reads are separate queries. Direct component/grid helpers expect validated metadata. Malformed persisted JSON or config IO may fail; no additional catch. Model binding and tenant middleware can reject before action. Newly tracked entity on validation failure is not committed by this method. One save does not mean all reads are in a transaction.

## 6. Deferred improvements (not implemented)
Separating orchestration into services, improving concurrent ID allocation, tightening dynamic label validation, centralizing error factories, changing query tracking or optimizing traversal requires separately approved behavior and regression review.

## 7. Verification
Static source comparison against baseline. Runtime build, HTTP and database regression tests were not executed here. See [module checklist](README.md).
