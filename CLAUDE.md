# CLAUDE.md

## Overview
Dynamic Form Prototype - simple local Web API + React app

One tenant-scoped form page backed by SQL Server. The JSON field configuration drives static fields; SQL definitions and dependency rules drive conditional fields. Category IDs load cascading child options. Student Status and Designation control conditional visibility and mandatory status. Source of truth: the original BRD sections 1–9 plus its Enhancement Addendum (version 0.1, 20 November 2026).

This is a prototype. Keep it simple. Do not add layers, libraries or features the BRD does not ask for.

## Tech Stack
- .NET 10, ASP.NET Core Web API with Controllers (not Minimal APIs)
- EF Core 10 with SQL Server (assumed from "SQL"; confirm before changing)
- DataAnnotations for request validation
- Swagger/OpenAPI for API documentation (local testing)
- React + TypeScript (Vite), Fetch API, React state only
- Runs locally only. No Docker, hosting or CI.

## Architecture
- Single Web API project plus a single React app (no modules, no vertical slices)
- Controllers call the EF Core DbContext directly
- API is plain REST, JSON in and out
- The page builds its form from the JSON config; it has no hard-coded fields
- Manual mapping with extension methods

## Project Structure
- api/DynamicForm.Api/Controllers/ - ConfigController, RecordController
- api/DynamicForm.Api/Models/ - FormRecord entity
- api/DynamicForm.Api/Dtos/ - Request/response records
- api/DynamicForm.Api/Data/ - AppDbContext, migrations
- api/DynamicForm.Api/Config/form-config.json - Field configuration served by the API
- api/DynamicForm.Api/Program.cs - DI composition, CORS, Swagger
- web/src/api/ - API calls
- web/src/components/ - DynamicForm and one component per field type
- web/src/types/ - Config and record types
- web/src/App.tsx - Page load logic, reads `static` from the URL

## File Naming
- Controllers/[Name]Controller.cs
- Dtos/[Name]Dto.cs (one positional record per file or small group)
- Models/[Entity].cs
- Data/AppDbContext.cs
- Mapping/[Entity]Mapping.cs (extension methods)
- web: PascalCase.tsx for components, camelCase.ts for helpers

## Core Behaviour (from the BRD)

### Static vs dynamic mode
- `?static=true` renders base fields only (no Expiry fields)
- `?static=false` renders base fields plus Expiry date and Expiry time
- Missing parameter means static mode
- The original request wrote `?static=true` for both cases; we assume dynamic is `static=false`. Do not change this without asking.

### Page load
1. GET the field config
2. GET the single record
3. If a record exists, fill the form. If not, start blank using the config defaults
4. Render only fields that apply to the current mode (hide fields where `dynamicOnly` is true when static)

### Save
1. PUT the form values to the API (pass the same `static` value)
2. API creates the record if none exists, otherwise updates it
3. Show a success notification and keep the saved values on screen
4. In static mode the API must leave stored Expiry values unchanged (never clear them)

## JSON Field Configuration
Each field has: `key`, `label`, `type` (`text`, `list`, `options`, `date`, `time`), `required`, `default`, `dynamicOnly`, and `options` for list and options types. The API serves `Config/form-config.json` as-is. No admin screen.

```json
{
  "fields": [
    { "key": "name", "label": "Name", "type": "text", "required": true, "default": "", "dynamicOnly": false },
    { "key": "category", "label": "Category", "type": "list", "required": true, "default": "General", "options": ["General", "Finance", "Operations"], "dynamicOnly": false },
    { "key": "priority", "label": "Priority", "type": "options", "required": true, "default": "Medium", "options": ["Low", "Medium", "High"], "dynamicOnly": false },
    { "key": "expiryDate", "label": "Expiry date", "type": "date", "required": false, "default": null, "dynamicOnly": true },
    { "key": "expiryTime", "label": "Expiry time", "type": "time", "required": false, "default": null, "dynamicOnly": true }
  ]
}
```

Name, Category and Priority are sample base fields and can be replaced.

## API Endpoints
- GET /api/config - Return the JSON field configuration
- GET /api/record - Return the single record, or 404 if none
- PUT /api/record?static=true|false - Create or update the single record; ignore Expiry fields when static=true

## Business Rules
- Exactly one record exists (fixed Id = 1). Every load and save works on it
- Base fields are required; Expiry date and Expiry time are optional
- No other validation for now (no "expiry must be in the future" rule)
- Expiry time is stored in UTC (ExpiryDate as DateOnly, ExpiryTimeUtc as TimeOnly)
- Config fields have default values, so a field added later works with the existing record

## Code Conventions
- Positional records for request/response DTOs
- File-scoped namespaces
- Primary constructors for dependency injection
- Sealed classes for implementations
- Internal by default, public only where required (controllers, DTOs)
- async/await for all database calls
- TypeScript strict mode; function components and hooks only

## Patterns We Use
- Controllers with `[ApiController]` and attribute routing
- EF Core DbContext directly in controllers
- Manual mapping with extension methods
- DataAnnotations (`[Required]`) for required base fields
- ActionResult<T> return types (200, 404)
- One generic DynamicForm component that renders from the config

## Patterns We Do NOT Use
- Repository pattern
- AutoMapper or any mapping library
- MediatR, CQRS or handler layers
- Modular monolith or vertical slice structure
- FluentValidation, Result<T>
- Authentication, JWT, roles
- Redux or any state management library
- [FromServices] attribute

## Out of Scope (do not build)
- Login, authentication, roles or permissions
- A list or table of saved records
- Extra validation rules
- An admin screen to edit the JSON config
- Deployment, hosting, external integrations or notifications

## Testing
- Optional for the prototype; add only if asked
- xUnit if tests are added
- Test naming: [Method]_[Scenario]_[ExpectedResult]
- Manual check against the acceptance criteria below

## DI Registration
- Program.cs: AddControllers, AddDbContext<AppDbContext> (SQL Server connection string from appsettings), AddEndpointsApiExplorer, AddSwaggerGen
- CORS: allow the React dev origin (http://localhost:5173) for local development
- No custom auto-scanning needed

## Acceptance Criteria
1. `?static=true` shows base fields and no Expiry fields
2. `?static=false` shows base fields plus Expiry date and Expiry time
3. No saved record: form opens blank with defaults. Saved record: form opens filled in
4. Save writes to the database and shows a success notification
5. Reloading after a save shows the saved values
6. Saving in static mode leaves previously saved Expiry values unchanged
7. Changing the JSON config (for example, adding a field) changes what the page renders without changing page code

## How to Work in This Repo
- Build in small increments, in this order: database and model, API endpoints, JSON config, React page, static/dynamic switching, save and notification
- Explain each piece of code you add: what it does, why this approach, trade-offs
- After each step, list the files created or changed
- Prefer the simplest thing that satisfies the BRD. If a requirement is unclear, ask instead of guessing

## Commands
```
# API
cd api/DynamicForm.Api && dotnet run

# Web
cd web && npm install && npm run dev
```


---

## Current implementation baseline — 20 November 2026

This section is authoritative for the cascading dropdown and conditional mandatory implementation. It supersedes older endpoint and field-model notes above where they conflict. The original prototype behaviour (static/dynamic mode, one record per tenant, hidden-value preservation) remains in force.

### Current data model

- `Categories`: tenant-owned category master; `Id` is the stable parent ID.
- `CategoryDependentOptions`: tenant-owned child options keyed by `TenantId` and `ParentCategoryId`.
- `FormRecords.Category`: retained as a display/compatibility value.
- `FormRecords.CategoryId`: stable foreign key to the tenant's category.
- `FormRecords.CategoryDependentOptionId`: selected child option; its composite foreign key ensures it belongs to the selected category and tenant.
- `FormRecords.StudentStatus`: controlling value ("Yes" or "No").
- `DynamicFieldDefinitions`: dynamic field metadata/options.
- `DynamicFieldDependencies`: reused for visibility rules. Nullable `RequiredOverride` means null = use the definition's default Required; true/false overrides it for the matching parent selection.
- Do not create a duplicate `DynamicFieldValidationRules` entity while the existing dependency table can express the required rule.

### Current API routes

New frontend calls use:
- GET `/api/v1/form-configurations`
- GET `/api/v1/form-records/current`
- PUT `/api/v1/form-records/current?static=true|false`
- GET `/api/v1/categories?page=1&limit=100`
- GET `/api/v1/categories/{parentCategoryId}/dependent-options?page=1&limit=100`
- GET `/api/v1/conditional-field-rules?parentFieldKey={key}&selectedValue={value}&page=1&limit=100`

The original `/api/config`, `/api/record`, `/api/form/config`, `/api/form-record`, `/api/form/dependent-fields` and `/api/form-record/save` routes are kept as compatibility aliases. Do not remove them while upgrading clients.

All requests require the existing local `X-Tenant-Id` header (or the supported `tenantId` query parameter). This is prototype tenant selection, not authentication or authorization.

### Cascading dropdown behaviour

1. React fetches tenant categories from the paginated categories API.
2. The Category dropdown stores the category ID as its value, while the API record keeps the category name for compatibility/display.
3. When Category changes, clear `categoryDependentOptionId` and the old child options immediately.
4. Fetch child options using the selected Category ID.
5. Disable the child dropdown when Category is empty or the options request is pending.
6. Ignore stale responses from earlier parent selections.
7. Save the child option ID only if the API verifies the option belongs to the selected parent and tenant.

The migration backfills existing FormRecords.Category values to Categories and seeds standard local sample categories/options for tenants 1 and 2. Existing tenant records and field-definition tenants are also included. The cascading SQL seed script also ensures the sample categories and child options exist for its selected @TenantId, so it can initialize another test tenant.

### Conditional field and required behaviour

- Static `studentStatus` is always present.
- Student Status = Yes has no employment dependent fields.
- Student Status = No loads the configured `designation` field.
- Designation = Architect or Other loads `organizationType` with RequiredOverride = true.
- Designation = Developer loads `organizationType` with RequiredOverride = false.
- These are sample tenant rules and are seeded by `database/Seed-CascadingDropdowns-ConditionalMandatory.sql`.
- A field is validated as required only when currently visible and its effective required value is true.
- Hidden dynamic values stay in storage and are not overwritten just because they are hidden.
- Backend validation derives the applicable fields from current parent values and rejects stale/non-applicable submitted fields.

### API implementation rules

- Use resource nouns, plural collection names and major URL version `/v1`.
- GET is read-only; use PUT for replacing/upserting the current form resource.
- Bound every collection response with `page` and `limit` (default 50, maximum 100) and return `items`, `page`, `limit`, `total`.
- Return ASP.NET Core Problem Details for errors with a stable machine-readable `code`; field validation errors must be keyed by field key.
- Use meaningful 200, 201, 204, 400, 404, 409, 410, 422 and 500 statuses. Never return 200 for an error.
- Keep Swagger/OpenAPI aligned with the route and DTO contracts.
- Validate tenant, category, child-option and dynamic-field ownership on the server.
- Configure CORS for the local React origin and propagate `X-Correlation-ID` for request tracing.
- Use structured logging and never log form field values.
- Do not add authentication/authorization, caching, rate limiting, API gateways, circuit breakers, gRPC, GraphQL, event-driven features or HATEOAS in this prototype increment.

### Seed and verification order

1. Start the API once; EF Core applies pending migrations.
2. Run `database/Seed-ConditionalFieldVisibility-Sample.sql` for the configured test tenant if those baseline dynamic definitions/dependencies are not already present.
3. Run `database/Seed-CascadingDropdowns-ConditionalMandatory.sql` for the configured test tenant. This script ensures sample Categories and child options exist for its @TenantId, then seeds the conditional employment fields and rules.
4. Run API build: `cd api/DynamicForm.Api && dotnet build`.
5. Run frontend checks: `cd web && npm run build && npm run lint`.

Do not assume the SQL seed scripts have run merely because the migration has run. The migration creates the schema and sample categories/options for the built-in test tenants; the SQL seed scripts ensure categories/options for the selected test tenant and create sample dynamic field definitions and conditional rules.
