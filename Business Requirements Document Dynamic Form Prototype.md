# Business Requirements Document: Tenant-Aware Dynamic Form Prototype

**Document version:** 0.3  
**Date:** 20 November 2026  
**Status:** Draft for review  
**Application:** DynamicFormPrototype  
**Environment:** Local development prototype  
**Technology stack:** React + TypeScript, ASP.NET Core Web API (.NET 10), EF Core 10, SQL Server

---

## 1. Purpose and overview

This document defines the requirements for a configuration-driven dynamic form. The form renders fields using configuration returned by the API and persists values in SQL Server.

Version 0.3 extends the existing form requirements with two scenarios:

1. **Cascading dependent dropdowns:** selecting a parent category (for example, Operation) loads a child dropdown using the selected parent's ID. Clearing or changing the parent resets the child selection.
2. **Conditional visibility and mandatory validation:** a response such as Student = Yes/No determines whether employment-related fields are shown. A selected designation such as Architect or Other can make the next dependent dropdown mandatory.

All dropdown relationships and conditional validation rules must be data-driven and retrieved through APIs. React must not hardcode tenant-specific option mappings or business conditions.

The existing static/dynamic page mode remains supported. A request using `?static=true` shows the static fields; `?static=false` enables the configured dynamic fields. A missing parameter defaults to static mode.

## 2. Business objectives

- Render configured static and dynamic fields.
- Load child dropdown options using a selected parent category ID.
- Reset dependent dropdown values and options when a parent changes or is cleared.
- Show or hide fields according to parent selections.
- Change a field's mandatory status according to configured conditions.
- Validate applicable mandatory fields before saving and show a clear warning when values are missing.
- Keep tenant-specific configurations isolated.
- Use versioned, resource-oriented REST APIs with consistent validation and error responses.
- Preserve previously saved values for fields that are temporarily hidden, unless a specific requirement says they must be cleared.

## 3. Scope

### 3.1 In scope

- One local form page.
- Static fields including Name, Category and Priority (subject to the existing prototype configuration).
- Dynamic fields described by API configuration.
- Static and dynamic modes controlled by the `static` query parameter.
- Existing form-record retrieval and create/update behaviour.
- Tenant-aware field definitions, dropdown options and dependency rules.
- Parent-child dropdown option lookup by parent ID.
- Dependent dropdown reset when the parent is changed or cleared.
- Conditional field visibility and mandatory status.
- Client-side and server-side validation of currently applicable required fields.
- Warning message and prevention of save when required values are missing.
- SQL Server persistence and Swagger/OpenAPI documentation.

### 3.2 Out of scope

- Authentication and authorization (OAuth, JWT, roles or policies).
- Caching, ETags and distributed cache.
- Rate limiting.
- API gateway, circuit breakers, gRPC, GraphQL, event-driven integration and HATEOAS.
- Admin UI for editing configuration.
- External integrations and production hosting.
- Complex condition groups with AND/OR expressions in the first implementation.

## 4. Users and tenant context

The prototype has no login or role management. Tenant context must still be supplied/resolved by the application's existing local configuration mechanism. A request must not be allowed to combine a parent from one tenant with child options or field definitions from another tenant.

The exact tenant-resolution mechanism is an implementation decision to confirm against the current code. Do not assume that a caller-supplied TenantId is trusted in a future authenticated deployment.

## 5. Existing form concepts and data

The current prototype contains a form record with static values and configured dynamic fields. The current repository's end-to-end documentation describes a single record with Id = 1 and dynamic presentation fields backed by explicit columns. This is the current implementation limitation, not a claim that arbitrary new dynamic values are already schema-less.

The requirements below describe the target extension. Before implementing persistence, inspect current entities and migrations and decide whether to extend the single-record schema or introduce the tenant-aware normalized tables described here. Do not silently mix the two persistence models.

### 5.1 Existing form record

The current prototype stores Name, Category and Priority and includes ExpiryDate and ExpiryTimeUtc. Existing static-mode behaviour must remain: saving in static mode must not overwrite or clear previously stored dynamic-only values.

### 5.2 Field definitions

A field definition describes the field's key, label/title, control type, format, default value, required behaviour and display order. Dropdown and radio fields also need a source of options or an API-backed option configuration.

### 5.3 Dynamic field values

The persistence model must associate a saved value with the form record and field definition. Where the application is upgraded to support arbitrary configured fields, use stable field-definition identifiers rather than relying only on display labels.

### 5.4 Tenant isolation

Every tenant-scoped configuration and value query must apply the tenant constraint. Child field definitions and dropdown options must belong to the same tenant as the parent rule and form record.

## 6. Requirement A: cascading dependent dropdowns

### 6.1 Description

The form must support a parent dropdown and a dependent child dropdown. When the user selects a parent option, the client obtains that option's ID and requests the corresponding child options from the API.

Example parent options:

| Category ID | Category |
|---:|---|
| 1 | Operation |
| 2 | Finance |
| 3 | Administration |

Example child options:

| Child option ID | Parent Category ID | Child option |
|---:|---:|---|
| 101 | 1 | Production |
| 102 | 1 | Quality Control |
| 103 | 1 | Maintenance |
| 104 | 2 | Accounts |
| 105 | 2 | Budgeting |
| 106 | 3 | Human Resources |

When Operation (ID 1) is selected, the child dropdown must load Production, Quality Control and Maintenance. The actual category IDs and labels must come from the category master data; the sample values above are illustrative.

### 6.2 Parent-change and reset behaviour

- On parent selection, clear the previously selected child value immediately.
- Clear the old child options while the new options are being loaded.
- Request options using the current parent ID and tenant context.
- Enable the child dropdown only when a valid parent is selected and options are available.
- If the parent is cleared, set the child value to null/empty, clear its options and disable it.
- If there are no matching child options, show an empty-state message.
- Never submit a stale child value that does not belong to the current parent.
- Handle overlapping requests so a slow response for an earlier parent selection cannot replace options for a later selection.

### 6.3 Proposed data entity

Introduce a parent-child option entity (proposed name: `CategoryDependentOptions`). Confirm the actual category master table and existing schema before defining the foreign key.

| Column | Purpose |
|---|---|
| Id | Primary key |
| TenantId | Tenant owner |
| ParentCategoryId | Foreign key to the parent category |
| OptionValue | Stable child option value |
| OptionLabel | Display label |
| DisplayOrder | Sort order |
| IsActive | Whether the option is selectable |

Recommended integrity constraints:
- Foreign key from ParentCategoryId to the actual category master.
- Tenant-scoped index supporting lookup by TenantId, ParentCategoryId, IsActive and DisplayOrder.
- Uniqueness for a child option value within its tenant and parent, where appropriate.
- All active-option queries must filter by tenant and parent.

Sample SQL (the foreign key is intentionally omitted until the real category table is identified):

```sql
CREATE TABLE dbo.CategoryDependentOptions
(
    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    TenantId INT NOT NULL,
    ParentCategoryId INT NOT NULL,
    OptionValue NVARCHAR(100) NOT NULL,
    OptionLabel NVARCHAR(200) NOT NULL,
    DisplayOrder INT NOT NULL CONSTRAINT DF_CategoryDependentOptions_DisplayOrder DEFAULT 0,
    IsActive BIT NOT NULL CONSTRAINT DF_CategoryDependentOptions_IsActive DEFAULT 1
);

CREATE INDEX IX_CategoryDependentOptions_Tenant_Parent_Active_Order
ON dbo.CategoryDependentOptions
    (TenantId, ParentCategoryId, IsActive, DisplayOrder);
```

Illustrative seed data:

```sql
INSERT INTO dbo.CategoryDependentOptions
    (TenantId, ParentCategoryId, OptionValue, OptionLabel, DisplayOrder, IsActive)
VALUES
    (1, 1, 'PROD', 'Production', 1, 1),
    (1, 1, 'QC', 'Quality Control', 2, 1),
    (1, 1, 'MAINT', 'Maintenance', 3, 1),
    (1, 2, 'ACCOUNTS', 'Accounts', 1, 1),
    (1, 2, 'BUDGET', 'Budgeting', 2, 1);
```

## 7. Requirement B: conditional visibility and mandatory fields

### 7.1 Student/employment scenario

A controlling field asks: **Are you a student?** with Yes and No options.

- If Yes, employment-related fields must not be displayed or required.
- If No, applicable employment fields (including Designation) are shown according to configuration.
- If Designation is Architect or Other, the configured next dependent dropdown becomes mandatory.
- Other designation values follow their own configured visibility and required rules.
- Changing a parent selection triggers recalculation of downstream visibility and required status.

The exact identity of the next dropdown (for example, Organization Type, Employment Type or Organization Name) must be confirmed. The examples in this document use Organization Type as a placeholder, not a confirmed business label.

### 7.2 Proposed validation-rule entity

Introduce a rule entity (proposed name: `DynamicFieldValidationRules`) to represent condition-dependent visibility and required status.

| Column | Purpose |
|---|---|
| Id | Primary key |
| TenantId | Tenant owner |
| ParentFieldKey | Stable key of controlling field |
| TriggerValue | Parent value that activates the rule |
| TargetFieldDefinitionId | Field affected by the rule |
| IsVisible | Whether the target field is shown |
| IsRequired | Whether the target field is mandatory |
| IsActive | Whether the rule is enabled |
| DisplayOrder | Optional rule evaluation/display order |

The TargetFieldDefinitionId must reference a field definition belonging to the same tenant. ParentFieldKey is a stable logical field key; it is not necessarily a foreign key if the parent is a static property rather than a dynamic field definition.

Illustrative rules:

| Parent field | Trigger value | Target field | Visible | Required |
|---|---|---|---:|---:|
| isStudent | Yes | employmentDetails | No | No |
| isStudent | No | designation | Yes | Yes |
| designation | Architect | organizationType | Yes | Yes |
| designation | Other | organizationType | Yes | Yes |
| designation | Developer | organizationType | Yes | No |

### 7.3 Rule evaluation

- Evaluate rules using tenant, parent field key and selected value.
- Use stable field keys and stored IDs; do not use display labels as database identifiers.
- Only active rules and same-tenant target definitions may be returned.
- A field is mandatory only while it is visible and the applicable rule marks it required.
- Hidden fields must not block save.
- If the controlling selection changes, recalculate all affected downstream fields.
- The initial implementation supports one parent condition per rule and independent rule evaluation. AND/OR condition groups remain out of scope.
- Where multiple matching rules target the same field, define a deterministic precedence or reject conflicting configuration during validation; do not rely on arbitrary database row order.

## 8. Save validation and persistence

### 8.1 Required-field validation

Before save, validate every field that is currently visible and applicable:

- Required text fields must contain a non-whitespace value.
- Required dropdowns must contain a selected value that is valid for the current parent and tenant.
- Required radio/options fields must contain an allowed value.
- Hidden fields are excluded from required validation.
- A cleared parent means its child selection is empty and cannot be submitted as a valid child.
- The server must repeat the validation; client-side validation is for user experience only.

If validation fails, prevent the save request and show:

> Please fill in all mandatory fields before saving.

The message should identify the missing field labels and focus or highlight the relevant controls.

### 8.2 Preserve versus clear

UI reset and database deletion are different behaviours. When a parent changes, the current child selection must be reset immediately in the UI. Previously saved values for fields that become hidden should not be deleted merely because they are hidden, consistent with the existing dynamic-form requirement. On save, only applicable values should be changed; omitted hidden values must not be accidentally nulled. The final rule for unsaved values when a parent changes back must be confirmed.

### 8.3 Atomic save

Update the form record and its dynamic values in a database transaction when more than one row is changed. Validate submitted field IDs, tenant ownership, allowed child-option membership and current applicability before persisting.

## 9. API design standards

All newly designed or changed endpoints must follow the rules in this section. Authentication/authorization, caching, rate limiting and advanced architecture features are explicitly excluded from this prototype scope.

### 9.1 URI conventions

- Use plural resource nouns, not verbs.
- Use a major version in the path from the start: `/api/v1/...`.
- Use nested paths only for true resource ownership.
- Do not add minor or patch versions to the URI.

Illustrative resource paths:
- `/api/v1/form-configurations`
- `/api/v1/form-records/{id}`
- `/api/v1/categories/{parentCategoryId}/dependent-options`
- `/api/v1/conditional-field-rules`

### 9.2 HTTP methods and semantics

- GET retrieves resources and must never change server state.
- POST creates a resource or performs a non-idempotent operation.
- PUT replaces a full resource and must be idempotent.
- PATCH partially updates a resource and is not assumed to be idempotent.
- DELETE removes a resource and must be idempotent.
- HEAD and OPTIONS are also idempotent.
- Do not use GET for save, update, or other state-changing operations.

### 9.3 Versioning and deprecation

- Use major-version URL versioning, beginning with `v1`.
- Increment the major version only for breaking API changes.
- Track compatible minor/patch changes in release notes or the changelog, not in the URL.
- Document deprecated endpoints and a retirement timeline.
- Return `410 Gone` after an endpoint has been retired.

### 9.4 Pagination

Every collection endpoint must be paginated, including collection endpoints for options and configuration rules.

- Support `page` and `limit` query parameters.
- Provide a sensible default page size and enforce a maximum page size.
- Return pagination metadata such as total count, current page and page size.
- Consider cursor pagination only when dataset size or change rate justifies it; cursor pagination is not a current prototype requirement.

### 9.5 Error format

Use ASP.NET Core Problem Details (RFC 7807) consistently for errors.

Include:
- `type`
- `title`
- `status`
- `detail`
- `instance`
- A machine-readable application error code (for example, `VALIDATION_FAILED`).
- Per-field validation messages for invalid requests.

Do not expose stack traces, SQL details, secrets or internal implementation data in responses.

### 9.6 HTTP status codes

Use meaningful status codes:
- `200 OK` for successful reads and updates with a response body.
- `201 Created` for resource creation, including a `Location` header.
- `204 No Content` for successful operations with no response body.
- `400 Bad Request` for malformed or invalid request structure.
- `404 Not Found` when a resource does not exist.
- `409 Conflict` for conflicting state or uniqueness violations.
- `410 Gone` for retired endpoints.
- `422 Unprocessable Content` for semantically invalid submissions, such as a child option not belonging to the selected parent.
- `429 Too Many Requests` is not in the current scope because rate limiting is excluded.
- `500 Internal Server Error` for unexpected server errors.

Do not return HTTP 200 with an error represented only in the response body.

### 9.7 API documentation

- Generate an OpenAPI/Swagger specification from the API code.
- Document every endpoint's purpose, method, URI, path/query parameters, request headers, request and response schemas, example payloads, success codes and error cases.
- Keep the local Swagger UI aligned with the implemented contract.

### 9.8 Additional API quality requirements

- Validate all request inputs, including IDs, lengths, allowed values and tenant consistency.
- Configure CORS explicitly for the local React development origin.
- Include a correlation/request ID in logs and, where appropriate, responses.
- Use structured logging and avoid logging sensitive form values.
- Use asynchronous database access and cancellation tokens where supported.
- Keep response DTOs separate from EF entities; do not expose database entities directly.

### 9.9 Current-scope API contract (illustrative)

These are resource-oriented v1 examples. Final route names and response schemas must be aligned with the repository's existing controllers and implementation.

| Method | URI | Purpose |
|---|---|---|
| GET | `/api/v1/form-configurations` | Retrieve field configuration |
| GET | `/api/v1/form-records/{id}` | Retrieve a form record |
| PUT | `/api/v1/form-records/{id}` | Create/replace the addressed record according to the agreed record model |
| GET | `/api/v1/categories/{parentCategoryId}/dependent-options?page=1&limit=50` | Retrieve child options for a parent category |
| GET | `/api/v1/conditional-field-rules?parentFieldKey=isStudent&selectedValue=No&page=1&limit=50` | Retrieve conditional rules matching a parent selection |

For a singleton prototype record, the resource identity must still be explicit and stable (for example, a fixed record ID). Do not create both a collection route and a singleton route without a reason.

Illustrative dependent-options response:

```json
{
  "items": [
    { "id": 101, "value": "PROD", "label": "Production" },
    { "id": 102, "value": "QC", "label": "Quality Control" }
  ],
  "page": 1,
  "limit": 50,
  "total": 2
}
```

Illustrative validation error (Problem Details with an extension code and field errors):

```json
{
  "type": "https://example.invalid/problems/validation",
  "title": "Validation failed",
  "status": 422,
  "detail": "One or more fields are invalid.",
  "instance": "/api/v1/form-records/1",
  "code": "VALIDATION_FAILED",
  "errors": {
    "organizationType": ["Organization Type is required for the selected designation."]
  }
}
```

## 10. End-to-end workflows

### 10.1 Page initialization

1. React reads `static`; missing or any value other than exact `false` means static mode.
2. React requests the form configuration.
3. React requests the existing form record.
4. The API returns the record or the documented not-found response.
5. React initializes values from record values and configuration defaults.
6. React renders static fields. Dynamic mode additionally evaluates configured dependencies and renders applicable dynamic fields.

### 10.2 Cascading dropdown

1. User selects Operation.
2. React immediately clears the previous child selection and options.
3. React calls the v1 dependent-options resource using the selected parent ID.
4. Backend validates tenant and parent and queries active child options.
5. Backend returns a paginated list in display order.
6. React renders the returned options.
7. If parent is cleared, React clears and disables the child control without requesting options.
8. If parent changes again while a request is pending, only the response for the latest selection may be applied.

### 10.3 Conditional rules

1. User selects Student = Yes or No.
2. React requests applicable conditional rules.
3. Backend matches tenant, parent field key and selected value.
4. React applies visibility and required status to the returned fields.
5. If Student = No and Designation = Architect, React requests rules for that designation.
6. The configured next dropdown becomes required.
7. Parent changes trigger recalculation of affected descendants.

### 10.4 Save

1. User selects Save.
2. React validates all visible, applicable mandatory fields and current parent-child option membership.
3. If validation fails, React displays the warning and does not submit.
4. Otherwise React sends the v1 record request.
5. Backend validates structure, tenant ownership, applicability and mandatory fields again.
6. Backend persists the record and applicable values atomically.
7. API returns the saved representation.
8. React refreshes displayed values from the response and displays a success notification.

## 11. Business rules

- Static fields remain visible in both page modes.
- Dynamic fields are shown only in dynamic mode and when their configured conditions apply.
- The exact `static=false` value enables dynamic mode; missing parameter defaults to static.
- A child option must belong to the currently selected parent and tenant.
- Changing or clearing a parent resets the child's current selection.
- A child dropdown is unavailable until a valid parent has been selected and its options loaded.
- Student = Yes hides employment-related fields.
- Student = No displays the employment fields configured for that selection.
- Architect and Other activate the configured mandatory dependent dropdown.
- A field is mandatory only when it is visible and the applicable rule marks it required.
- Hidden fields do not block save.
- Static-mode saves must preserve previously stored dynamic-only values.
- Temporary hiding does not itself delete persisted values.
- All dependency and validation lookups are tenant-scoped.
- Conflicting active rules must be detected or resolved deterministically.
- API errors use the common Problem Details format.

## 12. Acceptance criteria

### Existing behaviour
1. `?static=true` shows static fields only.
2. `?static=false` enables configured dynamic fields.
3. A missing static parameter defaults to static mode.
4. Existing record values load; otherwise configuration defaults are used.
5. Save and reload preserve stored values.
6. Static-mode save does not clear dynamic-only values.

### Cascading dropdowns
7. Selecting Operation loads options configured for its parent ID.
8. Selecting a different category loads that category's options.
9. Changing the parent immediately clears the old child selection.
10. Clearing the parent clears child options and selection and disables the child control.
11. No matching child options produces an empty-state message.
12. A stale response from an earlier parent selection cannot overwrite the latest options.
13. API results are filtered by tenant, parent ID and active status.
14. A child value that does not belong to the current parent is rejected by the API on save.

### Conditional visibility and validation
15. Student = Yes hides employment-related fields.
16. Student = No shows the configured employment-related fields.
17. Architect makes the configured next dropdown mandatory.
18. Other makes the configured next dropdown mandatory.
19. Changing parent values recalculates downstream visibility and required status.
20. Hidden fields do not block save.
21. Missing visible mandatory fields produce a warning and prevent the save request.
22. The backend independently rejects a request missing applicable mandatory values.
23. A valid submission is persisted and returned successfully.

### API standards
24. New or changed API routes use plural resource nouns and the major version prefix `/v1`.
25. GET requests do not change state; method semantics and idempotency expectations are respected.
26. Every collection endpoint has bounded pagination and response metadata.
27. API errors use Problem Details with a machine-readable code and field-level errors when relevant.
28. Appropriate HTTP status codes are returned; errors are not wrapped in HTTP 200.
29. Swagger/OpenAPI documents the actual implemented API contract.
30. Input validation, CORS, correlation IDs and structured logging are implemented.

## 13. Assumptions and open questions

1. The existing category master table and its actual primary key must be confirmed before adding the child-options foreign key.
2. Operation is assumed to be a category master record; its ID, not its display text, is the parent key.
3. The exact child dropdown name and option source are not specified.
4. The exact next employment dropdown (Organization Type, Employment Type, Organization Name or another field) needs confirmation.
5. Whether Designation itself is always required for Student = No needs confirmation.
6. The required behaviour for designations other than Architect and Other needs confirmation.
7. Whether unsaved child selections should be restored when a parent is changed back is not specified. The immediate UI reset is required; persisted hidden-value retention remains as described above.
8. The current repository documents a singleton record. Whether the application must move to multiple form records per tenant needs confirmation.
9. Tenant identification must be aligned with the existing application configuration.
10. The current field option catalogue shape needs confirmation before finalizing response DTOs.
11. Exact pagination defaults and maximum limits should be selected based on the expected configuration sizes.

## 14. Final expected outcome

The prototype will remain a configuration-driven React form backed by ASP.NET Core and SQL Server. It will support cascading dependent dropdowns, correct parent-reset behaviour, conditional field visibility and conditional mandatory validation. It will prevent saving when applicable mandatory values are missing and will provide consistent, versioned, documented REST APIs.

Authentication/authorization, caching, rate limiting and advanced architecture options remain explicitly outside this implementation scope.
