# Dynamic Form Prototype — End-to-End Flow

This guide follows the current implementation from application startup through form initialization, user interaction, validation, gateway forwarding, persistence and reload. Examples use tenant 2 and the standard seed configuration; actual IDs, rules and available options depend on the database. See [BRD](Business%20Requirements%20Document%20Dynamic%20Form%20Prototype.md) Section 14 and [architecture](ARCHITECTURE.md).

## 1. High-level architecture

```mermaid
flowchart LR
 U[User] --> A[React App]
 A --> F[formApi.ts]
 F --> G[API Gateway]
 G --> M[(ApiMaster)]
 G --> B[Business API controllers]
 B --> C[form-config.json]
 B --> E[EF Core AppDbContext]
 E --> D[(SQL Server business tables)]
```

React does not choose a business server URL. It sends API codes to the gateway; the gateway looks up an active mapping for tenant, code and method, validates the target and forwards the request. This is a server-to-server proxy, not a browser redirect. Each successfully routed request adds gateway processing and an upstream HTTP call. The business application maintains one current record per tenant, not a fixed global record ID.

## 2. Local startup

From repository root, run in separate terminals:

```powershell
dotnet run --project api/DynamicForm.Api/DynamicForm.Api.csproj --launch-profile http
dotnet run --project api/DynamicForm.Gateway/DynamicForm.Gateway.csproj --launch-profile http
cd web
npm run dev
```

Business API listens on local HTTP 5196, gateway 5296, Vite normally 5173. Business Program.cs registers controllers, Problem Details, SQL Server DbContext, Swagger and CORS, applies pending migrations at startup, then serves controllers with correlation and tenant middleware. Gateway registers its own routing context, typed HTTP client and CORS; ApiMaster must already exist. Use an isolated verification database for startup and save tests. The existing SQL seed scripts insert missing sample definitions/rules, categories/options and gateway mappings; run only those needed in the intended database. They do not repair existing rows. See [database guides](docs/database).

Frontend settings: VITE_GATEWAY_URL (default http://localhost:5296) and VITE_TENANT_ID (default 2). Gateway requires positive X-Tenant-Id header. Direct business API accepts header or query fallback. Tenant selection is not authentication or authorization.

## 3. Responsibilities and source navigation

| Source | Responsibility |
|---|---|
| [main.tsx](web/src/main.tsx) | Mount App in StrictMode |
| [App.tsx](web/src/App.tsx) | Initialization, state/refs, request freshness, visibility, validation, save |
| [formApi.ts](web/src/api/formApi.ts) | Fetch transport, tenant header, API codes, pagination, errors |
| [componentMetadata.ts](web/src/componentMetadata.ts) | Validate/resolve metadata, scope standalone components |
| [dynamicOptions.ts](web/src/dynamicOptions.ts) | Order dependencies, resolve affected descendants, load options |
| [formValues.ts](web/src/formValues.ts) | Restore string state and build save payload |
| [formValidation.ts](web/src/formValidation.ts) | Required field checks and error mapping |
| [DynamicForm.tsx](web/src/components/DynamicForm.tsx) | Render configured items and manage grid editor |
| [FieldRenderer.tsx](web/src/components/FieldRenderer.tsx) | Primitive field renderer selection |
| [DynamicField.tsx](web/src/components/DynamicField.tsx) | SQL-defined dynamic field renderer |
| [componentRegistry.ts](web/src/components/componentRegistry.ts) | Explicit supported component implementations |
| [DynamicGrid.tsx](web/src/components/DynamicGrid.tsx) | Grid columns, view/edit/delete and display labels |
| [ComponentPopup.tsx](web/src/components/ComponentPopup.tsx) | Native modal editor, local validation and focus |
| [useComponentDraft.ts](web/src/hooks/useComponentDraft.ts) | Isolated draft state, option loading and retry |
| [componentDraft.ts](web/src/componentDraft.ts) | Draft creation, edits, validation, row conversion |
| [gridMetadata.ts](web/src/gridMetadata.ts), [gridValues.ts](web/src/gridValues.ts), [gridLabels.ts](web/src/gridLabels.ts) | Grid configuration, local collections, payload and display labels |
| [Gateway Program.cs](api/DynamicForm.Gateway/Program.cs) | Route handler, validation and service composition |
| [ApiRoutingService.cs](api/DynamicForm.Gateway/Services/ApiRoutingService.cs) | ResolveAsync and BuildTarget |
| [ApiProxyService.cs](api/DynamicForm.Gateway/Services/ApiProxyService.cs) | ForwardAsync and response forwarding |
| [ConfigController.cs](api/DynamicForm.Api/Controllers/ConfigController.cs) | Config and conditional fields |
| [CategoriesController.cs](api/DynamicForm.Api/Controllers/CategoriesController.cs) | Tenant categories and dependent options |
| [RecordController.cs](api/DynamicForm.Api/Controllers/RecordController.cs) | Current record and validated save |
| [form-config.json](api/DynamicForm.Api/Config/form-config.json) | Base metadata, controllingFields and reusable definitions |
| [Mapping](api/DynamicForm.Api/Mapping) | DTO conversion, component/grid validation and persistence |
| [AppDbContext.cs](api/DynamicForm.Api/Data/AppDbContext.cs) | Business schema and relationships |

## 4. Gateway request lifecycle

1. Public client helper calls requestJson or request; request combines gateway base URL and path, sets X-Tenant-Id and redirect:error.
2. Gateway Program maps /api/gateway/{code}; sets Cache-Control:no-store and generated X-Correlation-ID; validates positive tenant and uppercase code syntax.
3. ApiRoutingService.ResolveAsync queries ApiMaster without tracking by tenant, code, method and IsActive. Missing mapping returns 404; routing DB exception returns 503.
4. BuildTarget substitutes supported positive integer path parameters (parentCategoryId/id), consumes them from query, validates HTTP(S) absolute URL, allowed origin, no embedded credentials/query/fragment or recursive gateway target; adds only permitted single-valued query parameters.
5. ApiProxyService.ForwardAsync constructs HttpRequestMessage with original method, tenant and correlation headers, optional Accept and request body/content type for non-GET/HEAD. HttpClient has 30-second timeout, automatic redirects/cookies/proxy disabled.
6. Upstream status/content type/body are buffered and returned; 204 has no response body. Other upstream headers (including Location) are not generally forwarded. Upstream redirects become 502; transport failure 502; timeout 504 unless caller cancellation.
7. Business middleware resolves tenant and correlation, and controller performs relevant validation and queries. Gateway itself does not execute business persistence.

| Frontend helper | Code | Method | Seeded business route |
|---|---|---|---|
| getConfig | GET_FORM_CONFIG | GET | /api/v1/form-configurations |
| getRecord | GET_FORM_RECORD | GET | /api/v1/form-records/current |
| executeConfiguredApi | GET_CATEGORIES | GET | /api/v1/categories |
| executeConfiguredApi | GET_DEPENDENT_OPTIONS | GET | /api/v1/categories/{parentCategoryId}/dependent-options |
| getDependentFields | GET_CONDITIONAL_FIELDS | GET | /api/v1/conditional-field-rules |
| saveRecord | FORM_SAVE | PUT | /api/v1/form-records/current |

Browser endpoints are /api/gateway/{code}. Categories/options allow page and limit; dependent options consume parentCategoryId; conditional fields also allow parentFieldKey and selectedValue; save allows static. Existing direct business compatibility routes remain available.

## 5. Page initialization

Open http://localhost:5173/?static=false for dynamic mode. Missing static parameter or anything except literal false selects static mode.

```mermaid
sequenceDiagram
 participant U as Browser
 participant A as App.tsx
 participant G as Gateway
 participant B as Business API
 participant D as SQL
 U->>A: Mount
 par Configuration
 A->>G: GET_FORM_CONFIG
 G->>B: Resolve and forward
 B->>D: Tenant dynamic definitions
 B-->>A: Via gateway, raw configuration
 and Current record
 A->>G: GET_FORM_RECORD
 G->>B: Resolve and forward
 B->>D: Tenant record with values
 B-->>A: Via gateway, record or 404
 end
 A->>A: Resolve metadata
 A->>G: GET_CATEGORIES
 G->>B: Resolve and forward
 B-->>A: Via gateway, paged categories
 A->>A: Build initial values
 A->>G: GET_DEPENDENT_OPTIONS if applicable
 G->>B: Resolve and forward
 B-->>A: Via gateway, paged options
 A->>G: GET_CONDITIONAL_FIELDS if dynamic and applicable
 G->>B: Resolve and forward
 B-->>A: Via gateway, matching definitions
 A->>A: Restore grids and publish state
 A-->>U: Render form
```

App.load starts getConfig and getRecord concurrently. ConfigController.Get reads trusted JSON, validates grid metadata and returns fields, controllingFields, componentDefinitions and ordered tenant dynamic definitions. RecordController.Get loads current tenant record with DynamicFieldValues and ComponentValues, maps DTO and returns 404 if absent. Client currently treats any 404 as no record (including missing gateway mapping).

resolveFormMetadata validates supported component definitions, keys, columns and dependency graph. Independent API fields load first. Category options become id/name lookup; buildInitialValues restores saved category ID or resolves name/default, static values and dynamic labels, and scoped component values. Null becomes empty for controlled inputs. Invalid saved master selections clear before dependent API fields load. buildGridValues creates independent configured row collections. App publishes results only if mount not cancelled; cleanup invalidates request generations.

## 6. Rendering and user interaction

Configured base fields in both modes:

| Key | Control | Required |
|---|---|---|
| name | Text | Yes |
| category | API dropdown | Yes |
| categoryDependentOptionId | Dependent API dropdown | No |
| priority | Low/Medium/High | Yes |
| studentStatus | Yes/No | Yes |
| addresses | Address grid | Yes |

DynamicForm renders metadata items, reusable components and grids. Dynamic mode additionally renders current visibleDynamicFields through DynamicField. Supported dynamic controls include date/calendar/calander, time, input/text, number, textarea, list/dropdown, options/radio and checkbox. Time input retains seconds when configured; values are stored as strings, not fixed expiry columns. Unsupported types return no control.

### 6.1 Cascading options
Category metadata uses GET_CATEGORIES with responseMapping items/id/name. Dependent category uses GET_DEPENDENT_OPTIONS, dependsOn category, pathParameters.parentCategoryId = $category and responseMapping items/id/label. Numeric IDs normalize to strings for controls.

When Finance changes to Operations:
- handleChange writes latest value, finds all affected API descendants, clears selections/options immediately, marks loading/disabled and increments per-field request identifiers.
- refreshFieldOptions delegates to loadFieldOptions and executeConfiguredApi; missing/failed parent prevents dependent request. Only matching latest identifier updates that field.
- Gateway binds selected positive ID to business target; CategoriesController validates parent tenant and active status, then returns active children ordered by DisplayOrder and label.
- With standard seeds, Operations yields Production, Quality Control and Maintenance; Finance yields Accounts and Budgeting. Actual active rows determine options. Empty parent disables child; empty results show empty state.

Configured API executor supports known category/dependent-option codes and legacy equivalent URLs only. It resolves dollar bindings, validates mapping and reserved query parameters, loads pages of 100, checks total/shape/duplicate IDs/progress and limits to 1000 pages. Backend default page size 50, maximum 100.

### 6.2 Conditional visibility and mandatory status
App.resolveVisibleFields iterates controllingFields in configured order (category, priority, studentStatus, designation). Static parent qualifies immediately; dynamic parent only after it becomes visible. Category ID resolves to name for rules. Nonblank selection calls getDependentFields through gateway. ConfigController validates configured parent, normalizes parent key, queries active matching tenant dependencies/definitions, returns page and effective RequiredOverride ?? Required. Client accumulates pages, merges by definition ID, rejects conflicting requiredness and sorts by displayOrder then label. Conditional refresh uses generation checks and keeps hidden values in state.

Standard sample employment flow:
```mermaid
flowchart TD
 S{Student status} -->|Yes| H[Employment fields hidden]
 S -->|No| D[Designation required]
 D -->|Architect or Other| R[Organization Type required]
 D -->|Developer| O[Organization Type optional]
```

Priority and category rules can activate other fields simultaneously. Actual tenant configuration controls visibility; there is no hardcoded expiry pair. Frontend is single-pass in controllingFields order; backend save independently expands eligible dynamic parents iteratively. Conditional pagination has no explicit client progress guard/cap; do not conflate with configured options.

## 7. Reusable components and grid editor

componentDefinitions.address contains addressType, addressLine1, addressLine2, country, state, city and postalCode. AddressLine2 is optional; remaining children required. AddressType options Primary/Shipping/Billing/Office/Other and country India/USA are static in current metadata. Grid addresses references address definition and displays Type, Address, City, Country, Postal Code columns. Other child fields remain part of each row.

Standalone component instances scope keys and bindings to instance key; optional instance becomes active when any child has nonblank value. Current form uses required address grid, not standalone address instances. Registry explicitly supports address renderer.

1. User clicks Add or Edit; DynamicForm opens ComponentPopup with grid and optional original row. Native dialog manages focus; useComponentDraft initializes isolated scoped values.
2. Draft changes clear affected API descendants, refresh options with generation checks and preserve unrelated edits. Retry reloads failed options. Current address fields use static options; API-backed children are supported by shared loader.
3. Popup Save validates current draft; loading/errors block local submission. buildDraftRow preserves original row ID and existing historical child keys when editing; new row gets UUID. Parent handleSaveGridRow uses saveLocalGridRow to enforce ownership/identity, collision and collection limits.
4. View displays details, API labels resolved independently without changing saved IDs. Confirm Delete removes selected row locally; cancel confirmation leaves it. Popup Cancel/Escape discard draft; main form submit blocked while editor open.
5. No database write occurs from grid actions. Required grid needs at least one valid row; maximum 100 rows. Main save is the persistence boundary.

## 8. Main form validation and save

App.handleSubmit checks synchronous save guard, pending dependencies/options and loading failures. It validates applicable required fields (checkbox requires exact true), then grids; focuses invalid control or validation summary. If valid it sets saving guard, calls toSavePayload and saveRecord. Static mode sends empty dynamic field list; both modes submit configured components and grid collections.

Illustrative payload (IDs must be replaced by actual active tenant IDs; selected rules and required fields depend on fixture):

```json
{
  "name": "Regression Example",
  "category": "Finance",
  "categoryId": 17,
  "categoryDependentOptionId": null,
  "studentStatus": "Yes",
  "priority": "Medium",
  "dynamicFields": [],
  "components": [],
  "grids": [
    {
      "gridKey": "addresses",
      "rows": [
        {
          "rowId": "example-row-1",
          "componentKey": "address",
          "values": {
            "addressType": "Primary",
            "addressLine1": "10 Test Street",
            "addressLine2": "",
            "country": "India",
            "state": "Andhra Pradesh",
            "city": "Tirupati",
            "postalCode": "517501"
          }
        }
      ]
    }
  ]
}
```

This example illustrates static-mode shape; do not use empty dynamicFields in dynamic mode when required rules apply. Browser sends PUT /api/gateway/FORM_SAVE?static=true (or false), Content-Type application/json and tenant header.

### 8.1 Backend execution order
1. MVC automatic request validation (400 on invalid model state); RecordController.Put resolves tenant.
2. Validate exact Yes/No StudentStatus, active category (ID if supplied, otherwise name), optional active child belonging to tenant and selected parent. Normalize category display text and ID.
3. Load tracked current record including dynamic/component values; if absent allocate global Max(Id)+1 and add new tenant record.
4. Load tenant definitions. Dynamic mode resolves applicable rules independently using static parents category/priority/studentStatus plus eligible submitted dynamic parents. Conflicting overrides return 409. Reject nonapplicable submitted labels, invalid configured options and missing effective required fields (422). Static mode skips dynamic value updates.
5. Read form JSON; validate grid metadata (500 if invalid), standalone components and grids (422 field-keyed errors). Validate ownership, required rows/children, identities and configured options. Both modes perform component/grid checks.
6. dto.ApplyTo writes static values and submitted applicable dynamic values when dynamic. ComponentPersistence.Apply merges/removes submitted standalone instances. GridPersistence.Apply replaces submitted collections, deletes removed rows, inserts new rows, merges values and assigns DisplayOrder from row position.
7. One SaveChangesAsync persists the tracked changes; map response with all tenant definitions and saved components/grids. Return 201 for creation or 200 for update.

```mermaid
sequenceDiagram
 participant U as User
 participant A as App
 participant G as Gateway
 participant R as RecordController
 participant D as SQL
 U->>A: Click main Save
 A->>A: Validate and build payload
 A->>G: PUT FORM_SAVE
 G->>D: Active ApiMaster lookup
 G->>R: Forward with tenant and correlation
 R->>D: Load record, category, rules and options
 R->>R: Validate, map and apply changes
 R->>D: SaveChangesAsync
 D-->>R: Persisted state
 R-->>G: 200 or 201 + record DTO
 G-->>A: Status and JSON
 A->>A: Restore values and grids
 A-->>U: Saved successfully
```

Validation failures return before SaveChangesAsync. Save is not a separate HTTP operation for each row.

## 9. Storage and value preservation

| Table | Role |
|---|---|
| FormRecords | One current record per tenant; static values and selected category IDs |
| Categories | Active tenant parent categories |
| CategoryDependentOptions | Active tenant child options |
| DynamicFieldDefinitions | Tenant field metadata and options |
| DynamicFieldDependencies | Active conditional visibility and required overrides |
| DynamicFieldValues | Saved nullable string values per record/definition |
| FormComponentValues | Standalone and grid child values in JSON |
| ApiMaster | Gateway routing configuration |

FormComponentValues has tenant/record ownership, ComponentKey, stable InstanceKey, nullable GridKey, DisplayOrder and ValuesJson with JSON check constraint. Standalone GridKey is null. Hidden dynamic values are retained; static mode does not overwrite dynamic values. Submitted grids replace their collection; omitted grids retain existing rows (required effective rows still validated). Existing JSON keys omitted by submitted child values are retained when merging the same component definition. Adding a supported SQL dynamic field needs metadata/rules, not a new record column per field.

## 10. Response, reload and errors

Successful response passes through gateway, App rebuilds values and grids from saved record, clears validation state and displays Saved successfully. Reload repeats initialization and restores saved state. Client requestJson parses successful JSON; getRecord returns null on 404. ApiError preserves actual HTTP status and problem body, chooses validation messages, detail, title or fallback. App maps 400/422 to fields and grid paths, focuses applicable errors and displays unmatched messages. Network failures show connection error; failed configured options/conditional lookups block saves. Gateway creates correlation header for tracing. No automatic retry for general HTTP calls; editor option retry is explicit.

| Mode | Render | Save |
|---|---|---|
| Static (default) | Base fields, components, grids | Static/component/grid values; preserve dynamic values |
| Dynamic (static=false) | Same plus applicable conditional fields | Also submitted applicable dynamic values; preserve hidden values |

## 11. Read-only verification and demo

Use the isolated verification database and replace tenant as needed. Example checks:

```sql
SELECT TenantId, ApiCode, HttpMethod, TargetUrl, IsActive
FROM dbo.ApiMaster WHERE TenantId = 2 ORDER BY ApiCode;

SELECT Id, TenantId, Name, Category, CategoryId, CategoryDependentOptionId, StudentStatus, Priority
FROM dbo.FormRecords WHERE TenantId = 2;

SELECT v.FormRecordId, d.Label, v.Value
FROM dbo.DynamicFieldValues v
JOIN dbo.DynamicFieldDefinitions d ON d.Id = v.DynamicFieldDefinitionId AND d.TenantId = v.TenantId
WHERE v.TenantId = 2;

SELECT FormRecordId, ComponentKey, InstanceKey, GridKey, DisplayOrder, ValuesJson
FROM dbo.FormComponentValues WHERE TenantId = 2
ORDER BY GridKey, DisplayOrder;
```

Demo: open dynamic mode, inspect Gateway Network calls, switch Finance/Operations, set Student No and compare Architect/Developer requiredness, enter valid fields, add two address rows, edit/cancel/delete locally, inspect SQL before main Save, save, reload, compare SQL again and demonstrate static-mode preservation. Use two configured test tenants for isolation checks. See [regression plan](docs/FINAL_REGRESSION.md).

## 12. Existing limitations

Tenant header is not authorization. Current ID allocation Max+1 may race. Conditional client traversal and backend traversal differ as described above. Conditional pagination lacks progress guard. Client getRecord treats all 404s as absence. The gateway does not forward every upstream header. Startup migrations require care; existing seed scripts do not repair mappings. These are existing behavior, not proposed changes.


## TR-06 — File stream forwarding
The feature branch adds POST FILE_UPLOAD and FILE_UPLOAD_RAW routes via the existing tenant-specific ApiMaster lookup. The proxy forwards the original request stream and Content-Type (including boundary), with a known Content-Length when supplied; no file-format-specific parsing. The business API reads either one multipart file section or the raw octet-stream using the same incremental SHA-256 and byte-count service. Default limits: 50 MiB individual file, 51 MiB request, 120-second upload timeout; regular API timeout stays 30 seconds. Uploads do not persist files or form data. Tenant identification is not authentication. See [final regression](docs/TR-06-FINAL-REGRESSION.md) for setup, test evidence and release gate. Source implementation is committed; builds and runtime tests are pending. No merge without explicit approval.
