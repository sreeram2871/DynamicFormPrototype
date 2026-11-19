# Conditional Dynamic Field Visibility

## Architecture retained

The feature is implemented in the existing application:

- React + TypeScript + Vite.
- ASP.NET Core Web API using controllers.
- Entity Framework Core and SQL Server.
- Existing FormRecords, DynamicFieldDefinitions, and DynamicFieldValues tables.
- Existing X-Tenant-Id request header, with tenantId query support for the BRD example routes.
- Existing API routes remain available; the route aliases in the BRD are supported too.

## Dependency relationship

DynamicFieldDependencies defines when a dynamic child field is visible:

- TenantId identifies the owning tenant.
- ParentFieldKey identifies a static controlling field (currently category or priority).
- TriggerValue is the selected controlling value.
- DynamicFieldDefinitionId references the child field definition.
- DisplayOrder sets the order within a matched condition.
- IsActive enables or disables the rule.

The relationship from (TenantId, DynamicFieldDefinitionId) to (TenantId, Id) on DynamicFieldDefinitions is a composite foreign key. SQL Server prevents a dependency from referencing another tenant's field definition.

ParentFieldKey is a validated logical reference because the static fields are columns in FormRecords, not rows in DynamicFieldDefinitions.

DynamicFieldDefinitions.OptionsJson stores option values for dynamic list and radio controls as a JSON array. This resolves the BRD's open item about the source of dropdown/radio options by storing them with each dynamic field definition.

## API routes

Both existing routes and BRD-style aliases are supported:

- GET /api/config and GET /api/form/config
- GET /api/config/dependent-fields and GET /api/form/dependent-fields
- GET /api/record and GET /api/form-record
- PUT /api/record?static=true|false and POST /api/form-record/save?static=true|false

Existing React requests continue to use the original routes and X-Tenant-Id header. The aliases accept tenantId as a query parameter when the header is absent.

GET /api/config returns static field metadata, all dynamic definitions for the tenant, and the controllingFields list.

GET /api/config/dependent-fields?parentFieldKey=priority&selectedValue=Low returns matching dynamic definitions for the current tenant.

GET /api/record returns all configured dynamic values, including values for hidden fields. This allows the UI to restore them later.

The save endpoint creates or updates the tenant's form record. It saves only currently applicable dynamic fields in dynamic mode. The API independently checks the dependency rules and required visible fields. Static-mode saves leave every dynamic value unchanged.

The frontend retrieves field definitions for each configured controlling field, merges the results, removes duplicates, and refreshes visible fields without reloading the page.

## Configuring controlling fields

The API configuration file declares the controlling keys as category and priority. Only keys in this list are accepted by the dependent-fields endpoint. The record save validation currently supports these two static fields.

## Local setup

1. Run the API. Program.cs applies pending EF Core migrations on startup.
2. Run database/Seed-ConditionalFieldVisibility-Sample.sql in the DynamicFormPrototype database.
3. Ensure the SQL script TenantId matches VITE_TENANT_ID in the web app. The current frontend default is tenant 2.
4. Run the React application and open the page with static=false.
5. Change Priority between Low, Medium, and High. Change Category to Finance or Operations to see independent visibility rules combine.
6. Save and reload. Previously saved dynamic values remain stored while hidden and reappear when their visibility conditions match again.

## Supported dynamic field types

The renderer supports date, calendar, the legacy Calander spelling, time, text, the legacy input type, number, textarea, list, dropdown, options, radio, and checkbox. List and options controls use OptionsJson. Unknown types are skipped rather than causing the form to fail.

## Initial limitations and open requirements

- Each dependency row represents one equality condition. Multiple controlling fields are evaluated independently and their visible fields are combined. Combined rule groups such as Category = Finance AND Priority = High are not implemented in this version; the BRD places them out of scope.
- The BRD requires UTC conversion for dynamic time fields but leaves tenant timezone configuration open. A time-of-day value cannot be reliably converted without knowing the source timezone and an applicable date (for daylight-saving transitions). This implementation preserves the configured time string; UTC conversion requires the timezone decision before it can be completed safely.
- The current tenant identity mechanism remains a POC header/query parameter, not authentication or authorization.
- Saving uses one EF Core SaveChangesAsync call for the main record and child values; SQL Server relational providers execute the save atomically in a transaction when multiple commands are needed.
