# Conditional Dynamic Field Visibility

## Architecture retained

The feature is implemented in the existing application:

- React + TypeScript + Vite.
- ASP.NET Core Web API using controllers.
- Entity Framework Core and SQL Server.
- Existing FormRecords, DynamicFieldDefinitions, and DynamicFieldValues tables.
- Existing X-Tenant-Id header for tenant selection.
- Existing GET /api/config, GET /api/record, and PUT /api/record?static= endpoints.
- Missing static query parameter continues to mean static mode.

## Dependency relationship

DynamicFieldDependencies defines when a dynamic child field is visible:

- TenantId identifies the owning tenant.
- ParentFieldKey identifies a static controlling field (currently category or priority).
- TriggerValue is the selected controlling value.
- DynamicFieldDefinitionId references the child field definition.
- DisplayOrder sets the order for this matched condition.
- IsActive enables or disables the rule.

The relationship from (TenantId, DynamicFieldDefinitionId) to (TenantId, Id) on DynamicFieldDefinitions is a composite foreign key. SQL Server therefore prevents a dependency from referencing another tenant's field definition.

ParentFieldKey is a validated logical reference because the static fields are columns in FormRecords, not rows in DynamicFieldDefinitions.

DynamicFieldDefinitions.OptionsJson stores the available choices for dynamic list and options fields as a JSON array.

## API behaviour

- GET /api/config returns static field metadata, all dynamic definitions for the tenant, and the controllingFields list.
- GET /api/config/dependent-fields?parentFieldKey=priority&selectedValue=Low returns matching dynamic definitions for the current tenant.
- GET /api/record returns all configured dynamic values, including values for hidden fields. This allows the UI to restore them later.
- PUT /api/record?static=false saves static values and currently applicable dynamic values. The API independently validates the dependency rules and required visible fields.
- PUT /api/record?static=true saves only static values and leaves every dynamic value unchanged.

The frontend retrieves field definitions for each configured controlling field, merges the results, removes duplicates, and refreshes visible fields without reloading the page.

## Configuring controlling fields

The API configuration file declares the controlling keys as category and priority. Only keys in this list are accepted by the dependent-fields endpoint. The record save validation currently supports these two static fields.

## Local setup

1. Run the API. Program.cs applies pending EF Core migrations on startup.
2. Run database/Seed-ConditionalFieldVisibility-Sample.sql in the DynamicFormPrototype database.
3. Ensure the SQL script TenantId matches VITE_TENANT_ID in the web app. The current frontend default is tenant 2.
4. Run the React application and open the page with static=false.
5. Change Priority between Low, Medium, and High. Change Category to Finance or Operations to see independent visibility rules combine.
6. Save and reload. Previously saved dynamic values remain in SQL Server while hidden and reappear when their visibility conditions match again.

## Supported dynamic field types

The renderer supports date, calendar, the legacy Calander spelling, time, text, the legacy input type, number, textarea, list, dropdown, options, radio, and checkbox. List and options controls use OptionsJson. Unknown types are skipped rather than causing the form to fail.

## Initial limitation

Each dependency row represents one equality condition. Multiple controlling fields are evaluated independently and their visible fields are combined; a matching child appears only once. Combined rule groups such as Category = Finance AND Priority = High are not implemented in this version.
