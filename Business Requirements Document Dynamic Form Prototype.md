# Business Requirements Document: Dynamic Form Prototype

Original draft v0.1 · 11 November 2026 · Local prototype

**Current scope update — 4 December 2026:** Sections 14–16 consolidate the implemented gateway, metadata-driven fields, reusable components, grids and file streaming. Sections 1–13 retain historical requirements and examples; where they conflict, Sections 14–16 supersede them for the current prototype. This is documentation alignment, not approval of additional features.

## 1. Purpose and overview

This document describes the business requirements for a small prototype web page that captures a few details in a form and saves them to a database. A JSON configuration returned by the API describes which fields the page renders, so the user interface can change at runtime without changing the page code. A query parameter on page load, `static`, decides whether two extra fields (Expiry date and Expiry time) are shown.

The prototype is for local use only and is intentionally kept simple.

## 2. Scope

**In scope**

- One form page with text, list and options fields.
- Loading and saving a single record to a SQL database.
- A JSON field configuration, served by an API endpoint, that drives which fields render.
- Static and dynamic page modes controlled by the `static` query parameter.
- A success notification after a save.

**Out of scope**

- Login, authentication and user roles.
- A list or table of saved records.
- Field validation beyond default required rules.
- An admin screen for editing the JSON configuration.
- Deployment, hosting and any external system integration.

## 3. Users and permissions

- There is one kind of user: anyone who opens the page.
- Any user can view and change the data. There are no roles and no restricted areas.
- Whoever maintains the JSON configuration does so outside the page (for example, directly in the database or API code). No user-facing configuration screen is required.

## 4. Functional requirements

### 4.1 Form fields

The form contains a small set of base fields shown in every mode, plus two dynamic-only fields.

| Field | Type | Shown in |
| --- | --- | --- |
| Name (sample) | Text | Static and dynamic |
| Category (sample) | List (dropdown) | Static and dynamic |
| Priority (sample) | Options (radio buttons) | Static and dynamic |
| Expiry date | Date | Dynamic only |
| Expiry time | Time | Dynamic only |

The three base fields are sample fields chosen for the prototype and can be renamed or replaced without changing the requirements.

### 4.2 Page load workflow

1. The page requests the field configuration from the API.
2. The page requests the single record from the API.
3. If the record exists, the form is filled with its values so the user can edit it.
4. If no record exists, the form starts blank (with default values from the configuration).
5. The page renders the fields listed in the configuration for the current mode.

### 4.3 Static and dynamic modes

- `?static=true`: the page renders the base fields only. Expiry date and Expiry time are not shown.
- `?static=false`: the page renders the base fields and the two dynamic-only fields.

The original request used `?static=true` for both cases. This document assumes the dynamic mode uses `static=false`. If the parameter is missing, the page uses static mode.

### 4.4 Save workflow

1. The user edits the form and selects Save.
2. The page sends the values to the API.
3. The API creates the record if none exists, or updates the existing record.
4. On success, the page shows a success notification and keeps the saved values on screen.
5. In static mode, values previously saved for Expiry date and Expiry time are left unchanged in the database.

### 4.5 JSON field configuration

The API returns a JSON object that describes the fields. The page builds its form from this object. Each field entry has an identifier, a label, a type, a default value, a required flag and a flag marking it as dynamic-only.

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

Fields in the configuration have default values, so a field added later still works with the existing record.

## 5. Business rules and constraints

- Only one record exists in the system. Every load and save works on that record.
- Base fields are required by default. Expiry date and Expiry time are optional.
- No further validation is required for now (for example, there is no rule that the expiry must be in the future).
- Expiry time is stored in UTC.
- Fields defined in the JSON configuration have default values.
- The solution must stay simple. Avoid extra layers, patterns or features that the prototype does not need.

## 6. Technical constraints

- Back end: .NET Web API using controllers.
- Front end: React.
- Database: SQL.
- Runs locally on the developer's machine only.

## 7. Integration requirements

- The page and the API communicate over a plain REST API with three endpoints: get the field configuration, get the record, and save the record.
- The API reads and writes the SQL database.
- No external systems, third-party services or notifications are needed.
- No future integrations are planned.

## 8. Assumptions and open items

- The base fields (Name, Category, Priority) are samples and can be replaced.
- Dynamic mode uses `static=false` and a missing parameter means static mode.
- Base fields are treated as required and the Expiry fields as optional.
- In static mode, saved Expiry values are preserved, not cleared.
- The JSON configuration is maintained outside the page, with no admin screen.

## 9. Acceptance criteria

1. Opening the page with `?static=true` shows the base fields and no Expiry fields.
2. Opening the page with `?static=false` shows the base fields plus Expiry date and Expiry time.
3. With no saved record, the form opens blank (using default values). With a saved record, the form opens filled in.
4. Selecting Save writes the values to the database and shows a success notification.
5. Reloading the page after a save shows the saved values.
6. Saving in static mode does not change previously saved Expiry values.
7. Changing the JSON configuration (for example, adding a field) changes the fields the page renders without changing the page code.

---

## 10. Enhancement Addendum — Cascading Dropdowns and Conditional Mandatory Fields

**Addendum version:** 0.1  
**Added:** 20 November 2026  
**Relationship to original BRD:** This addendum extends the requirements above. Sections 1–9 are retained as originally written. Where the addendum introduces new behaviour, it is an additional requirement for the next implementation increment.

### 10.1 Purpose

This enhancement adds two scenarios to the existing dynamic form:

1. Load a dependent dropdown based on the selected parent category ID.
2. Show or hide a dependent field and make it mandatory or optional according to the selected value in its parent field.

The field relationships and conditions must be retrieved dynamically through APIs and maintained in SQL Server configuration. React must not hardcode category-to-option mappings or conditional mandatory rules.

### 10.2 Requirement A — Parent-child cascading dropdown

A new dependent dropdown must be displayed on the same form page. Its options are determined by the selected parent category.

Example parent category data:

| Category ID | Category |
|---:|---|
| 1 | Operation |
| 2 | Finance |
| 3 | Administration |

Example dependent dropdown data:

| Child option ID | Parent Category ID | Dependent option |
|---:|---:|---|
| 101 | 1 | Production |
| 102 | 1 | Quality Control |
| 103 | 1 | Maintenance |
| 104 | 2 | Accounts |
| 105 | 2 | Budgeting |
| 106 | 3 | Human Resources |

When Operation (Category ID 1) is selected, the application must load Production, Quality Control and Maintenance. These IDs and labels are examples; implementation must use the real category master data.

#### 10.2.1 Parent-change and reset behaviour

- When a parent option is selected, the client must use its ID to request the child options.
- When the parent selection changes, the previous child selection must be cleared immediately.
- Old child options must be cleared while the new options are being loaded.
- When the parent is cleared or empty, the child selection and child options must also be cleared, and the child dropdown must be disabled.
- The child dropdown must remain disabled until a valid parent is selected and its options are loaded.
- If the selected parent has no child options, display an appropriate empty-state message.
- The application must never submit a stale child value that does not belong to the current parent.
- If multiple requests overlap because a user changes the parent quickly, a late response for an earlier parent must not replace the options for the latest selection.

#### 10.2.2 New database entity

Introduce a new entity/table, provisionally named `CategoryDependentOptions`, to store child options against their parent category.

| Column | Purpose |
|---|---|
| Id | Primary key |
| TenantId | Tenant identifier, where tenant isolation applies |
| ParentCategoryId | ID of the parent category |
| OptionValue | Stable value stored for the child option |
| OptionLabel | Text displayed in the child dropdown |
| DisplayOrder | Option display order |
| IsActive | Whether the option is available for selection |

The ParentCategoryId must reference the existing category master table. The actual category table name and key type must be confirmed from the repository before creating the foreign key. A tenant-scoped lookup index should support filtering by TenantId, ParentCategoryId and IsActive, and ordering by DisplayOrder. Duplicate active option values within the same tenant and parent should be prevented where appropriate.

Illustrative SQL (the foreign key is intentionally omitted until the real category table has been confirmed):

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

Illustrative rows:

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

### 10.3 Requirement B — Conditional visibility and mandatory status

A controlling field asks: **Are you a student?** with Yes and No values.

Expected behaviour:

| Parent selection | Expected behaviour |
|---|---|
| Student = Yes | Employment-related fields must not be shown or required |
| Student = No | Applicable employment-related fields must be displayed |
| Student = No and Designation = Architect | The configured next dependent dropdown becomes mandatory |
| Student = No and Designation = Other | The configured next dependent dropdown becomes mandatory |

The exact label and meaning of the next dropdown (for example, Organization Type, Employment Type or Organization Name) must be confirmed before implementation. Organization Type may be used as a sample only.

#### 10.3.1 Conditional rule configuration

Introduce a rule entity, provisionally named `DynamicFieldValidationRules`, to configure visibility and mandatory status.

| Column | Purpose |
|---|---|
| Id | Primary key |
| TenantId | Tenant identifier |
| ParentFieldKey | Stable key identifying the controlling field |
| TriggerValue | Parent value that activates the rule |
| TargetFieldDefinitionId | The field affected by the rule |
| IsVisible | Whether the target field is displayed |
| IsRequired | Whether the target field is mandatory |
| IsActive | Whether the rule is enabled |
| DisplayOrder | Optional rule evaluation/display order |

Illustrative configuration:

| Parent field | Trigger value | Target field | Visible | Required |
|---|---|---|---:|---:|
| isStudent | Yes | employmentDetails | No | No |
| isStudent | No | designation | Yes | Yes |
| designation | Architect | organizationType | Yes | Yes |
| designation | Other | organizationType | Yes | Yes |
| designation | Developer | organizationType | Yes | No |

The TargetFieldDefinitionId must reference a field definition owned by the same tenant. ParentFieldKey is a stable logical key; it may identify a static field and therefore is not necessarily a foreign key to DynamicFieldDefinitions.

#### 10.3.2 Rule evaluation

- Retrieve active rules using TenantId, ParentFieldKey and TriggerValue.
- Apply visibility and mandatory status to the matching target field.
- If Student = Yes, employment-related fields must be hidden and must not block save.
- If Student = No, configured employment fields must be shown.
- If Designation = Architect or Other, the configured next dropdown must be visible and mandatory.
- A field is mandatory only while it is visible and the applicable rule marks it required.
- When a parent value changes, recalculate affected dependent fields.
- The initial implementation supports one parent condition per rule and independent rule evaluation. Combined AND/OR rule groups are outside the initial scope.
- Conflicting active rules for the same field and condition must be rejected during configuration validation or resolved by an explicit deterministic precedence.

### 10.4 Dynamic API requirements

The client must call APIs to retrieve dependent options and conditional rules. It must not maintain hardcoded mappings in React.

Illustrative resource operations (final route naming must follow the API standards in Section 11):

| Method | Illustrative URI | Purpose |
|---|---|---|
| GET | `/api/v1/categories/{parentCategoryId}/dependent-options?page=1&limit=50` | Retrieve child options for the selected parent category |
| GET | `/api/v1/conditional-field-rules?parentFieldKey=isStudent&selectedValue=No&page=1&limit=50` | Retrieve rules applicable to a parent selection |

The dependent-options operation must validate the tenant and parent category, query only active child options belonging to that parent and tenant, order them by DisplayOrder and return pagination metadata.

Example response:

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

The conditional-rules operation must return enough metadata for the client to determine field visibility and mandatory status. It must filter by tenant and active status.

### 10.5 Mandatory field validation before save

Before saving, the application must validate every currently visible and applicable mandatory field.

- Required text values must not be empty or whitespace only.
- Required dropdowns must contain a valid selected option.
- A child dropdown value must belong to the currently selected parent and tenant.
- Hidden fields must not block save.
- Client-side validation must prevent unnecessary save requests and show a useful warning.
- Backend validation must repeat the checks; client-side validation alone is not sufficient.

When mandatory values are missing, show a warning equivalent to:

> Please fill in all mandatory fields before saving.

The message should identify the missing fields and highlight or focus the relevant controls. Saving may proceed only after all currently applicable mandatory fields pass validation.

### 10.6 Save and value preservation

Changing or clearing a parent must reset the child selection in the current UI state. This UI reset is distinct from deleting previously persisted values.

Fields that are temporarily hidden must not have their stored values deleted merely because they became hidden. This is consistent with the existing requirement to preserve dynamic-only values in static mode. On save, omitted hidden values must not accidentally be overwritten with null. The intended behaviour for restoring unsaved child values after changing a parent away and back is an open item to confirm.

The backend must validate that submitted child option IDs belong to the selected parent and tenant, and that submitted dynamic field IDs are applicable to the current configuration. Multi-row saves should use a database transaction so the record and its dependent values remain consistent.

### 10.7 Enhancement acceptance criteria

1. Selecting Operation loads child options configured for its category ID.
2. Selecting another parent loads only that parent's options.
3. Changing the parent immediately clears the previous child selection.
4. Clearing the parent clears the child selection and options and disables the child dropdown.
5. A parent with no child options displays an empty-state message.
6. An out-of-date response from an earlier parent selection cannot overwrite the latest dropdown options.
7. Only active child options for the current tenant and parent are returned.
8. A child value belonging to a different parent is rejected during save.
9. Student = Yes hides employment-related fields.
10. Student = No displays the configured employment-related fields.
11. Architect makes the configured next dropdown mandatory.
12. Other makes the configured next dropdown mandatory.
13. Changing a parent recalculates dependent visibility and required status.
14. Hidden fields do not block save.
15. Missing visible mandatory values display a warning and prevent saving.
16. The backend independently validates applicable mandatory fields.
17. A valid submission is saved and returned successfully.

---

## 11. API implementation rules for this project

The following API standards apply to new endpoints and any endpoint changed as part of this enhancement. These rules are the project's current API design baseline.

**Explicit exclusions for this prototype:** Authentication and authorization, caching, rate limiting and advanced architecture patterns are not required. For the original enhancement increment, OAuth/JWT, role/policy authorization, caching, rate-limit middleware, API gateway, circuit breakers, gRPC, GraphQL, event-driven architecture and HATEOAS were excluded. The subsequent gateway requirement in Section 14 supersedes the gateway exclusion; its no-store response header does not introduce caching.

### 11.1 Resource URIs

- Use plural nouns for resources, never verbs.
- Use a major version in the URL from day one: `/api/v1/...`.
- Use nested paths only for genuine resource ownership.
- Do not put minor or patch versions such as v1.1.0 in the path.

Examples:

- `/api/v1/form-configurations`
- `/api/v1/form-records/{id}`
- `/api/v1/categories/{parentCategoryId}/dependent-options`
- `/api/v1/conditional-field-rules`

### 11.2 HTTP methods and idempotency

- GET reads and must not change state.
- POST creates resources or performs an operation that is not guaranteed to be idempotent.
- PUT replaces a complete resource and must be idempotent.
- PATCH partially updates a resource; do not assume it is idempotent.
- DELETE removes a resource and must be idempotent.
- HEAD and OPTIONS are also idempotent.
- Never perform a save or other state change in a GET request.

### 11.3 Versioning and deprecation

- Use the major version in the URI, starting with v1.
- Increase the major version only for breaking changes.
- Record compatible minor and patch changes in release notes or a changelog, not the URL.
- Document deprecated endpoints with a clear retirement timeline.
- Return 410 Gone once an endpoint is retired.

### 11.4 Pagination

Every collection endpoint must use bounded pagination.

- Support `page` and `limit` query parameters.
- Provide a default page size and enforce a maximum page size.
- Return pagination metadata such as `total`, `page` and `limit`.
- Cursor pagination may be considered later for very large or frequently changing collections; it is not required unless the actual data volume justifies it.

### 11.5 Error handling

Use ASP.NET Core Problem Details consistently (RFC 7807).

Error responses should include:

- `type`
- `title`
- `status`
- `detail`
- `instance`
- A machine-readable application error code.
- Per-field messages for validation failures.

Do not expose stack traces, SQL errors, secrets or implementation internals.

Example:

```json
{
  "type": "https://example.invalid/problems/validation",
  "title": "Validation failed",
  "status": 422,
  "detail": "One or more fields are invalid.",
  "instance": "/api/v1/form-records/1",
  "code": "VALIDATION_FAILED",
  "errors": {
    "organizationType": [
      "Organization Type is required for the selected designation."
    ]
  }
}
```

### 11.6 HTTP status codes

Use appropriate status codes:

- 200 OK — successful read or update with a response body.
- 201 Created — resource created; include a Location header.
- 204 No Content — successful operation without a response body.
- 400 Bad Request — malformed request or invalid request structure.
- 401 Unauthorized — unauthenticated (only relevant if authentication is introduced in a future scope).
- 403 Forbidden — authenticated caller lacks permission (future scope).
- 404 Not Found — resource does not exist.
- 409 Conflict — uniqueness or state conflict.
- 410 Gone — retired endpoint.
- 422 Unprocessable Content — structurally valid request with invalid business semantics, such as a child option that does not belong to its selected parent.
- 429 Too Many Requests — not implemented in this prototype because rate limiting is excluded.
- 500 Internal Server Error — unexpected server failure.

Never return HTTP 200 with an error only in the response body.

### 11.7 OpenAPI and Swagger documentation

- Generate the OpenAPI specification from the API implementation.
- Document every endpoint's method, URI, parameters, headers, request schema, response schema, examples, success status codes and error cases.
- Keep Swagger UI current with the implemented contract.

### 11.8 Additional API quality requirements

- Validate request inputs, including IDs, string lengths, allowed values, tenant consistency and parent-child membership.
- Configure CORS explicitly for the React local development origin.
- Include request/correlation IDs in structured logs and propagate them where appropriate.
- Use structured logging; do not log sensitive form values unnecessarily.
- Use asynchronous database operations and cancellation tokens where supported.
- Return DTOs rather than exposing EF Core database entities directly.
- Keep API route, request and response naming consistent.

### 11.9 Illustrative v1 endpoint catalogue

The following routes are proposed resource-oriented examples. They must be reconciled with the current repository implementation before changing existing endpoints.

| Method | URI | Purpose |
|---|---|---|
| GET | `/api/v1/form-configurations` | Retrieve field configuration |
| GET | `/api/v1/form-records/{id}` | Retrieve a form record |
| PUT | `/api/v1/form-records/{id}` | Create or replace the addressed record under the agreed record model |
| GET | `/api/v1/categories/{parentCategoryId}/dependent-options?page=1&limit=50` | Retrieve child options for a parent category |
| GET | `/api/v1/conditional-field-rules?parentFieldKey=isStudent&selectedValue=No&page=1&limit=50` | Retrieve rules for a controlling field selection |

The current prototype has a single-record assumption. Keep the resource identifier stable and explicit; do not introduce redundant route variants. Existing endpoint compatibility and migration to v1 must be considered deliberately rather than silently breaking the frontend.

---

## 12. Enhancement assumptions and open questions

1. The actual category master table name, key type and relationship must be confirmed in the repository before creating the foreign key.
2. Operation is assumed to be a row in the category master; its primary key is used as ParentCategoryId.
3. The exact name and meaning of the dependent dropdown must be confirmed.
4. The exact next employment dropdown (Organization Type, Employment Type, Organization Name or another field) must be confirmed.
5. Whether Designation itself is always mandatory when Student = No must be confirmed.
6. The behaviour for designations other than Architect and Other must be confirmed.
7. The immediate UI reset of child selection is required. Whether an unsaved child selection is restored when a parent is changed back is not specified.
8. Existing hidden or dynamic values must not be deleted merely because their fields are hidden.
9. The current prototype's single-record storage assumption remains until a separate requirement changes it.
10. Tenant resolution and tenant-specific data ownership must be aligned with the existing implementation.
11. Default and maximum pagination limits must be selected based on the actual expected configuration size.
12. Authentication/authorization, caching, rate limiting and advanced API architecture remain out of scope for this increment.

## 13. Final expected outcome of the enhancement

The existing Dynamic Form Prototype requirements in Sections 1–9 remain intact. This addendum extends the application to support database-driven cascading dropdowns, parent reset behaviour, conditional field visibility, conditional mandatory rules and validation before saving.

The new API functionality must follow the resource-oriented, versioned, paginated and documented REST conventions in Section 11, with consistent Problem Details errors and meaningful HTTP status codes.

The prototype remains local and intentionally simple. Authentication/authorization, caching, rate limiting and advanced architecture patterns are excluded from this implementation increment.


---

## 14. Current consolidated requirements — Gateway, reusable components and grids

### 14.1 Scope and business behavior
The local prototype captures one current form record per tenant. It supports metadata-driven base fields and SQL-defined conditional fields, cascading API-backed options, conditional mandatory rules, reusable components and grid collections. React requests configuration and record through the gateway, initializes defaults if no record exists, restores saved values and displays success after valid save. No authentication, role-based authorization, admin configuration screen or deployment expansion is introduced. The grid lists child records, not a collection of main form records.

### 14.2 Form and metadata requirements
| Current field | Type | Required | Mode |
|---|---|---|---|
| Name | Text | Yes | Both |
| Category | API list | Yes | Both |
| Dependent Category | Cascading API list | No | Both |
| Priority | Options Low/Medium/High | Yes | Both |
| Are you a student? | Options Yes/No | Yes | Both |
| Address Details | Reusable component grid | Yes | Both |
| Applicable SQL-defined fields | Metadata-defined | Effective rule | Dynamic |

Static mode is default; static=false enables conditional fields. Existing expiry values are dynamic string values in the current data model, not fixed DateOnly/TimeOnly columns; no new timezone conversion requirement is inferred. JSON metadata supplies controllingFields, fields and componentDefinitions. The config response combines JSON with tenant-owned dynamic definitions. Configured API list sources use apiCode, method, parameter bindings and response mapping. The client must not hardcode category-to-child or conditional-rule mappings. Changing a controlling value resets affected API descendants, ignores stale responses and recalculates visible/required fields.

### 14.3 Conditional rules and validation
Use existing DynamicFieldDependencies with active rule and nullable RequiredOverride (null inherits definition Required). No new DynamicFieldValidationRules table is required. Standard sample rules: Student No requires Designation; Architect/Other require Organization Type, Developer makes it optional; Student Yes hides those employment fields when no other rule activates them. Actual rules are tenant-configured. Multiple applicable fields are merged; conflicting effective requirements are rejected according to existing implementation. Validate applicable mandatory values, category/option ownership, dynamic option membership and component/grid values server-side; client prevents invalid submissions. Hidden dynamic values remain stored, including after static saves. Omitted hidden values must not be overwritten.

### 14.4 API Gateway requirement
Place gateway before business API. Receive request with API code and tenant header, look up active target URL using tenant, code and method in API Master, validate destination and parameters, then forward to business API. Keep target URLs configurable in SQL rather than hardcoded in React; changing an approved mapping can change the destination without frontend rebuild. Current design is a reverse proxy, not HTTP redirect: gateway makes one upstream business HTTP request for a successfully routed request, in addition to its own lookup and processing. No claim of removing the network hop. Gateway must preserve method, request body, tenant/correlation headers and upstream status/content type/body; reject unsupported destination, path/query parameters and redirects. Gateway sets correlation ID and no-store. Tenant header is required at gateway; direct business API retains existing tenant query fallback.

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
| FORM_SAVE_WITH_FILES | PUT | /api/v1/form-records/current/with-files |
| FILE_VIEW | GET | /api/v1/attachments/view |
| FILE_DOWNLOAD | GET | /api/v1/attachments/download |

Client endpoint is /api/gateway/{code}; the business targets above are the seeded v1 mappings, not hardcoded frontend endpoints. FORM_SAVE uses static=true/false query; dependent options bind parentCategoryId; collection APIs use page/limit (default 50, max 100). Conditional requests use parentFieldKey and selectedValue. Existing legacy business aliases remain supported. Gateway errors include 400 invalid input, 404 absent/inactive mapping, 503 routing store failure, 502 destination/upstream/redirect failure and 504 timeout. Business validation retains 400, 404, 409, 422 and 500 as applicable. Creation returns 201 and update 200. The direct business Created result includes Location; current gateway forwards status/body/content type, not every upstream header. Problem Details requirements from Section 11 remain design guidance; gateway-specific errors do not all include an application code.

### 14.5 Reusable components and collections
Define reusable child metadata once and refer to it by componentKey. Standalone instances have independent scoped values, requiredness and API dependencies. Required instances always validate; optional instances validate required children when activated by nonblank values. A grid references a component definition and ordered display columns; the row retains all configured children, not only visible columns. Current addresses grid requires at least one valid row and supports at most 100 rows. Address fields: addressType (Primary, Shipping, Billing, Office, Other), addressLine1, optional addressLine2, country (India/USA), state, city and postalCode.

The user can Add, View, Edit and Delete rows. Add/Edit uses isolated modal draft; invalid draft blocks local save, Cancel/Escape discards changes, delete requires confirmation. Row IDs remain stable when editing; rows retain order and independent ownership. Grid editor saves locally only. Main form save validates all applicable fields and grids, persists changes together, and reload restores rows. API-backed grid labels are display-only and must not replace saved IDs. Required grids cannot be saved empty.

### 14.6 Data model and persistence
Current business entities: FormRecords, Categories, CategoryDependentOptions, DynamicFieldDefinitions, DynamicFieldDependencies, DynamicFieldValues, FormComponentValues and FormAttachments (TR-07). ApiMaster stores routing mappings with unique tenant/code/method. FormRecords has one record per tenant, not a fixed global ID. FormComponentValues uses tenant/record ownership, ComponentKey, InstanceKey, optional GridKey, DisplayOrder and valid ValuesJson; standalone GridKey null. Maintain tenant consistency and stable identifiers. Submitted grid collections replace their rows; omitted grids preserve existing rows subject to validation. Existing historical child keys are retained when merging values for the same component definition. Main save uses one EF SaveChangesAsync after validation and mapping. No new migrations or schema changes are specified by this documentation update.

### 14.7 Acceptance criteria for current scope
1. Static and dynamic mode load with correct metadata, options, defaults and existing tenant data.
2. All existing form operations use gateway API codes; active mappings resolve by tenant/method and invalid mappings fail appropriately.
3. Parent changes clear stale selections; latest dependent options and conditional visibility match configured data.
4. Conditional mandatory rules and server-side validation reject invalid input; hidden values remain stored.
5. Reusable instances and grids render configured fields; address rows can be added, viewed, edited, cancelled and deleted independently.
6. Invalid or empty required grid blocks save; local popup changes do not write to SQL before main save.
7. Valid main save persists current record, applicable dynamic values and grid rows; reload restores values, IDs and order.
8. Tenant-specific data and parent/child relationships remain isolated; tenant selection does not imply authorization.
9. Build, lint, utility tests and end-to-end regression verify existing behavior; results are recorded separately from this BRD.

See [ARCHITECTURE.md](ARCHITECTURE.md) for implementation flow and [final regression plan](docs/FINAL_REGRESSION.md) for testing. Original illustrative SQL and proposed entities in earlier sections are historical, not migration instructions.

## 15. File upload and stream forwarding (TR-06; historical UI, retained APIs)

Section 16 supersedes the independent main-form upload UI below. TR-06 technical endpoints remain supported.

### 15.1 Business objective and scope
Allow users to submit files such as Excel and CSV from the Dynamic Form page. Validate that the gateway forwards the original bytes to the configured business API. The transfer must be format-independent; no Excel or CSV parsing, import, permanent storage, file association to form records, download, or new business database table is required. Upload is independent of the main form Save action.

### 15.2 User interaction
- Place **+ Upload File** at the top-right of the Dynamic Form header in both static and dynamic modes. No permanent upload section at the bottom of the page.
- Open a native modal with a single file picker, selected filename and size, Remove, Cancel and Upload actions. No encoding dropdown or technical gateway terminology.
- Disable the header button while the form initializes, dependent options or conditional fields load, main Save runs, an address editor is open, or the upload modal is open. Missing mandatory form values and unsaved form changes do not block independent uploads when the form is otherwise ready.
- Disable modal Upload when no file is selected, the selected file is empty or exceeds the default 50 MiB limit, or an upload is active. Prevent repeated concurrent submission. Main Save is guarded while the modal is open.
- On successful upload and matching received size, close the modal and display a green **File uploaded successfully.** notification near the top-right for five seconds or until dismissed. To upload another file, reopen the modal.
- On failed upload, keep the modal open with a red user-friendly notification and allow retry for a valid selected file. Cancel, Close or Escape closes the modal and aborts an active request. New selection clears prior errors; successful uploads do not change current form or grid values.
- Do not expose tenant, SHA-256, correlation ID or server diagnostics in the user-facing notification. Technical response data remains available to developers in Network tools and Postman.

### 15.3 Integration and validation
The browser uses multipart form-data with one file field named file through POST FILE_UPLOAD; POST FILE_UPLOAD_RAW remains available for technical clients using application/octet-stream. ApiMaster maps tenant/code/method to the approved destination; both operations use the same proxy and generic file stream service. Preserve original request bytes, Content-Type and multipart boundary, known Content-Length, tenant and correlation headers. Calculate byte count and SHA-256 incrementally without buffering the entire file or depending on stream seekability. Return JSON validation result with success, message, tenantId, nullable fileName/contentType, fileSizeBytes, sha256 and correlationId. The default policy is 50 MiB per file, 51 MiB total request, 120 seconds upload timeout, and 30 seconds for regular requests. Backend policy is configurable; the frontend limit currently mirrors the default and must be aligned if changed. The server remains authoritative, including when request length is unknown. Reject empty/invalid multipart or additional sections (400), oversized uploads (413), unsupported media type (415), and invalid gateway routing or unavailable upstream using existing gateway status conventions. Cancellation must not produce a false success notification.

### 15.4 Acceptance criteria
1. Valid Excel and CSV transfer through both direct business API and gateway; raw and multipart uploads preserve independently verified byte count and SHA-256.
2. Incremental forwarding begins before the client finishes transmitting; measure memory and concurrent uploads in the verification environment.
3. Empty, oversized, malformed, cancelled and failed requests do not display success. Modal and notification states follow section 15.2.
4. Upload routes resolve per configured tenant; inactive/unknown routes and unapproved targets are rejected. Tenant identification is not production authentication.
5. File-only uploads do not write business form, dynamic or component data; no new migration is required. Existing TR-01–TR-05 behavior remains unchanged.
6. Execute build, unit, HTTP, UI, SQL and regression checks and record actual evidence in the existing regression plan. The implementation and merge approval are not evidence that every test passed.


## 16. Combined form and file integration (TR-07)

Merged in [PR #30](https://github.com/sreeram2871/DynamicFormPrototype/pull/30) on 4 December 2026. This section supersedes conflicting historical UI/save descriptions.

### 16.1 Business objective and requirements
Submit optional attachments together with all applicable dynamic form values, components and grids in one API request without browser postback. Route through the BFF reverse proxy using ApiMaster rather than hardcoded business URLs. Support immediate local selection, viewing, replacement, removal and additional files; persist actual bytes in a temporary development storage location on the business API server. No semantic document import or cloud storage is required.

### 16.2 User experience
The top-right + Upload File opens a native selection modal. Add to form is disabled until valid nonempty selection within limits; selection is local, not an upload. The compact collapsible attachment list shows type icons, sizes, Saved/Pending save/Replacement, count and View/Download/Change/Remove. Only PDF, JPEG, PNG and TXT with supported MIME types are preview candidates; binary signatures are checked for PDF/images. Unsupported View is disabled; failed preview shows an error rather than downloading. Download remains explicit. Changes persist only on successful main Save; reload discards unsaved changes.

### 16.3 Integration and storage
The main UI sends PUT /api/gateway/FORM_SAVE_WITH_FILES?static=true (or false), even with no attachments. Multipart sections must be ordered: payload (existing SaveRecordDto JSON), attachmentChanges (JSON with add, replace, remove), then files[clientId] for each added/replacement file. Existing files are not retransmitted. Browser generates the boundary. GET_FORM_RECORD returns attachment metadata (id, fileName, fileSizeBytes, contentType), never physical paths. FORM_SAVE JSON remains supported and preserves attachments.

TR-07 defaults: 50 MiB per file, five attachments per record, 252 MiB combined request, 512 KiB per JSON metadata section, 300 seconds gateway combined-upload and retrieval timeout. The gateway combined limits are configurable under FileStorage; business size limits are constants. TR-06 limits remain separate.

LocalFileStorageService stages bytes under DummyUploads/.staging, using a pooled 64 KiB buffer, counting and hashing SHA-256 while writing. It sanitizes names, checks path containment and reparse points, classifies preview MIME, and promotes files to Tenant_<tenant>/Record_<record>/<generated-id> with a safe extension (.bin for other formats). Root is FileStorage:RootPath relative to API content root unless absolute. DummyUploads is runtime-generated and Git-ignored; not a source folder. FormAttachments stores metadata, not bytes.

### 16.4 Acceptance criteria
1. Valid selection is immediately visible and does not trigger upload; invalid selection disables Add to form.
2. Main Save validates existing mandatory rules and sends one multipart PUT, with no native postback or separate file upload.
3. Save and reload restore all form, grid and attachment metadata; optional empty attachment list is valid.
4. SQL metadata and physical bytes agree on tenant, record, size and SHA-256; unchanged attachments are not duplicated.
5. View opens supported content; Download saves original bytes; unsupported View is disabled.
6. Successful replacement/removal updates metadata and removes old physical files after commit; failed or unsaved edits preserve prior saved files.
7. Cross-tenant requests and malformed or oversized submissions are rejected; legacy JSON and standalone TR-06 APIs remain supported.
8. Record actual build, UI, SQL, unit and regression evidence; merge is not a test-pass claim.

### 16.5 Prototype limitations
Tenant headers are filtering/routing, not authentication. No malware scanning, durable idempotency or automatic orphan reconciliation is implemented. Database and filesystem are not a distributed atomic transaction; uncertain commit outcomes require reconciliation. Browser preview/download buffers a Blob even though the gateway streams the response. Browser PDF support varies.

## TR-08 — Micro-frontend prototype (feature branch)
The core Webpack build supports optional runtime project extensions at `/?extensions=1&demoTenant=2` (add `&static=false` for dynamic mode). Normal URLs and Vite retain the existing workflow. The development-only project endpoint reads active tenant metadata via GET_PROJECT_CONFIG, using the existing tenant header. Tenant selection is a simulation, not authentication. The remote JavaScript is trusted and public on the local development servers; no cross-tenant asset authorization is implemented. Use synthetic data and an isolated database only.

The runtime loader validates the configured entry URL, caches scripts/containers/modules, initializes the Webpack default share scope and resolves exports. Project components and pages are selected by metadata. Configured onChange methods receive a frozen snapshot of core and synthetic draft values; only discountAmount and netAmount may be returned as draft updates. A revision guard ignores stale calculation results. Configured beforeSave methods run after existing validation and before the unchanged multipart save call. The extra client rule is not server-enforced. Discount and approval are illustrative, not persisted. Project navigation is within the extension panel; switching the test tenant reloads the page and discards unsaved state. A form-instance CustomEvent bus emits change/save/calculation/approval events; subscribers are cleaned up. Advanced production monitoring and performance work are deferred.
