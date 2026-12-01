# CLAUDE.md

## Overview
Local Dynamic Form Prototype: tenant-scoped React form, ASP.NET Core API Gateway and controller-based business API, backed by SQL Server. Use the [BRD](Business%20Requirements%20Document%20Dynamic%20Form%20Prototype.md), [architecture](ARCHITECTURE.md), current source and mirrored [file guides](docs/) together. Keep the prototype simple and preserve existing contracts.

## Tech stack and architecture
- .NET 10, ASP.NET Core controllers for business endpoints, Minimal API for gateway routing, EF Core 10 SQL Server, DataAnnotations, Problem Details and development Swagger.
- React, TypeScript, Vite, Fetch API, React state/hooks; no external state or HTTP library.
- Browser → API Gateway → API Master lookup → approved business API destination → EF Core/SQL Server.
- Controllers use DbContext directly and manual mapping/persistence helpers. No repository, CQRS, MediatR, AutoMapper, new dependency or extra layer without approval.

## Project structure
- api/DynamicForm.Gateway: Program.cs, Data/GatewayDbContext.cs, Services/ApiRoutingService.cs and ApiProxyService.cs.
- api/DynamicForm.Api: Controllers (Config, Categories, Record), Models, Dtos, Data/Migrations, Mapping, Middleware, Config/form-config.json, Program.cs and environment settings.
- web/src: App.tsx orchestration, api/formApi.ts transport, types, utilities, components, hooks/useComponentDraft.ts, main.tsx and index.css.
- database: existing seed scripts for sample rules, cascading options and API Master.
- web/tests: six Node test files. docs mirrors tracked source/configuration files; ARCHITECTURE.md is the current system guide.

## Core behavior
### Modes and initialization
Missing static query or any value other than literal false selects static mode. Static renders configured base items, reusable components and grids; dynamic adds applicable SQL-defined conditional fields. Expiry fields are no longer fixed columns or hardcoded UI fields. Load config and current record concurrently, resolve metadata via component registry, load independent API options, restore defaults/saved values, load dependent options in graph order, resolve conditional visibility in dynamic mode. One record per tenant, not fixed global ID.

### Metadata and dependencies
Config/form-config.json contains controllingFields, fields and componentDefinitions. Current base fields: name, category (API list), categoryDependentOptionId (optional API list), priority, studentStatus and required addresses grid. Primitive metadata supports text/list/options; SQL dynamic definitions support additional renderer types. API metadata uses method GET, apiCode, optional path/query bindings and responseMapping. Legacy known option URLs remain compatible; arbitrary URLs are not supported. Category selection stores ID string in UI, name/ID in record. Reset all affected API descendants immediately and reject stale results. Conditional rules use tenant-owned active DynamicFieldDependencies and nullable RequiredOverride; no separate validation-rule table. Student No activates designation; Architect/Other require organizationType; Developer makes it optional, subject to tenant seed rules. Hidden dynamic values retained.

### Reusable components and grids
Explicit componentRegistry maps address to AddressComponent. Standalone instances scope child fields and bindings by instance key. Grid metadata references reusable definition and columns; current addresses requires at least one row, maximum 100. Popup draft is independent, validates required children and option membership, uses stable row ID, supports Add/Edit/Cancel/Escape. View and confirmed Delete are local; only main form save writes to database. Preserve row order, identifiers, historical JSON keys and independent ownership. Required address children: addressType, addressLine1, country, state, city, postalCode; addressLine2 optional.

### Save
Block save during pending/failed option or conditional loading, invalid fields or grids, active editor or concurrent save. PUT FORM_SAVE with static flag. Backend validates tenant/category/child membership, applicable dynamic options and required rules in dynamic mode, component/grid metadata and values in both modes. One SaveChangesAsync after mapping and applying changes; 201 creation or 200 update. Restore response state; static save does not overwrite dynamic fields. Omitted grids retain effective existing rows; submitted collection replaces its rows, subject to validation.

## API contracts
All browser business calls use /api/gateway/{code} on VITE_GATEWAY_URL (default http://localhost:5296) and X-Tenant-Id from VITE_TENANT_ID (default 2).

| API code | Method | Business route |
|---|---|---|
| GET_FORM_CONFIG | GET | /api/v1/form-configurations |
| GET_FORM_RECORD | GET | /api/v1/form-records/current |
| FORM_SAVE | PUT | /api/v1/form-records/current |
| GET_CATEGORIES | GET | /api/v1/categories |
| GET_DEPENDENT_OPTIONS | GET | /api/v1/categories/{parentCategoryId}/dependent-options |
| GET_CONDITIONAL_FIELDS | GET | /api/v1/conditional-field-rules |
| FILE_UPLOAD | POST | /api/v1/files/upload |
| FILE_UPLOAD_RAW | POST | /api/v1/files/upload/raw |

The gateway validates positive tenant header and uppercase code, looks up active tenant/code/method in ApiMaster, binds positive path parameters and permitted query parameters, validates allowed origin, forwards method/body/tenant/correlation server-to-server. No browser redirect; no hardcoded target URLs in frontend. Gateway generates correlation ID and Cache-Control: no-store; preserves upstream status, content type and body, not every upstream header. Missing mapping 404, routing DB failure 503, invalid input 400, unapproved destination/upstream failure/redirect 502, timeout 504. Business API retains legacy aliases /api/config, /api/record, /api/form/config, /api/form-record, /api/form/dependent-fields, /api/form-record/save. Direct business requests accept tenant header or query fallback; gateway requires header. Tenant selection is not authentication/authorization. Preserve versioned paths, DTOs, paging (server default 50, max 100, client requests 100), error messages and status codes.

## Data and startup
Business tables: FormRecords, Categories, CategoryDependentOptions, DynamicFieldDefinitions, DynamicFieldDependencies, DynamicFieldValues, FormComponentValues. Grid ownership uses GridKey, InstanceKey, DisplayOrder, ValuesJson; standalone GridKey null. Composite tenant relationships and unique keys must remain intact. ApiMaster is created by existing SQL seed, not business EF migration. Business startup applies pending migrations; gateway has separate context. Use isolated verification DB. Do not run seeds blindly: insert-if-absent does not repair existing mappings or rules. No schema, connection string or configuration changes without approval.

## Conventions and scope
- Positional records for request/response DTOs
- File-scoped namespaces
- Primary constructors for dependency injection
- Sealed classes for implementations
- Internal by default, public only where required (controllers, DTOs)
- async/await for all database calls
- TypeScript strict mode; function components and hooks only
- Maintain existing public contracts, execution order and validation. Use type-only imports and controlled components.
- Do not add authentication, roles, admin UI, external integration, rate limiting, deployment infrastructure or new architecture unless separately approved. Gateway and grid support are already in scope.
- Update file-level docs when source changes; explain changes and verify diff. Do not assert regression pass without evidence.

## Local commands and tests
From repository root, in separate terminals:
```powershell
dotnet run --project api/DynamicForm.Api/DynamicForm.Api.csproj --launch-profile http
dotnet run --project api/DynamicForm.Gateway/DynamicForm.Gateway.csproj --launch-profile http
cd web
npm run dev
```
Business API 5196, gateway 5296, frontend 5173. For build/test:
```powershell
dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj
dotnet build api/DynamicForm.Gateway/DynamicForm.Gateway.csproj
cd web
npm ci
npm run build
npm run lint
node --test tests/*.test.mjs
```
Use compatible SDK/Node and existing lockfile. Six utility test files contain 29 declared tests. See [final regression plan](docs/FINAL_REGRESSION.md) for UI, API, SQL and tenant scenarios.

## File streaming (TR-06)
The existing gateway supports POST FILE_UPLOAD and FILE_UPLOAD_RAW, configured in ApiMaster per tenant/code/method. It forwards request streams, original content type and known content length without parsing file formats. The business API consumes one multipart file section or raw octet-stream, calculates SHA-256 and byte count incrementally, and returns validation JSON without storing files or modifying form records. Defaults: 50 MiB file, 51 MiB request, 120-second upload timeout (regular requests 30 seconds). The top-right Upload File action opens an independent modal; success closes it with a short notification, failure permits retry. See the BRD and END_TO_END_FLOW.md for the full behavior and the existing regression plan for tests. Runtime verification is recorded separately; tenant identification is not authentication.
