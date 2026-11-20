# Dynamic Form Prototype — End-to-End Flow

This document explains, in execution order, exactly what happens from the moment a user opens the
page to the moment a saved value is read back from SQL Server. Every behaviour described here is
backed by the current source code — nothing is hypothetical. File paths are relative to the
repository root.

## 1. High-level architecture

```mermaid
flowchart LR
    subgraph Browser
        A[App.tsx] --> B[DynamicForm.tsx]
        B --> C[TextField / ListField / OptionsField\n(static fields)]
        B --> D[DynamicField.tsx\n(dynamic fields)]
        A <--> E[api/formApi.ts]
    end
    E -- "GET /api/config" --> F[ConfigController]
    E -- "GET /api/record" --> G[RecordController]
    E -- "PUT /api/record?static=..." --> G
    F --> H[Config/form-config.json]
    G --> I[FormRecordMapping]
    I --> J[AppDbContext]
    J --> K[(SQL Server\nFormRecords table)]
```

- **Frontend**: React + TypeScript (Vite), `fetch`-based API calls, `useState` only (no Redux/MobX).
- **Backend**: ASP.NET Core Web API with Controllers, EF Core 10 + SQL Server, manual DTO mapping
  via extension methods (no AutoMapper).
- There is exactly **one** database record (`Id = 1`). Every GET/PUT works on that single row.

## 2. Responsibility of each important file

| Layer | File | Responsibility |
|---|---|---|
| Backend config | [`api/DynamicForm.Api/Config/form-config.json`](api/DynamicForm.Api/Config/form-config.json) | Source of truth for which fields exist: `fields` (static) and `dynamicFields` (dynamic), served as-is. |
| Backend | [`api/DynamicForm.Api/Controllers/ConfigController.cs`](api/DynamicForm.Api/Controllers/ConfigController.cs) | `GET /api/config` — reads `form-config.json` from disk and returns it unmodified. |
| Backend | [`api/DynamicForm.Api/Controllers/RecordController.cs`](api/DynamicForm.Api/Controllers/RecordController.cs) | `GET /api/record` (404 if none) and `PUT /api/record?static=` (create/update the single record). |
| Backend | [`api/DynamicForm.Api/Dtos/FormRecordDto.cs`](api/DynamicForm.Api/Dtos/FormRecordDto.cs) | Response shape: `Name`, `Category`, `Priority`, `DynamicFields: DynamicFieldDto[]` (`Label`, `Type`, `Value`, `Format`). |
| Backend | [`api/DynamicForm.Api/Dtos/SaveRecordDto.cs`](api/DynamicForm.Api/Dtos/SaveRecordDto.cs) | Request shape for `PUT`: `Name`, `Category`, `Priority` (all `[Required]`) + `DynamicFields: SaveDynamicFieldDto[]` (`Label`, `Value`). |
| Backend | [`api/DynamicForm.Api/Mapping/FormRecordMapping.cs`](api/DynamicForm.Api/Mapping/FormRecordMapping.cs) | `ToDto()` builds the `expiryDate`/`expiryTime` entries of `DynamicFields` from the entity. `ApplyTo()` writes `Name`/`Category`/`Priority` always, and `ExpiryDate`/`ExpiryTimeUtc` only when `includeExpiry` (dynamic mode) is true. |
| Backend | [`api/DynamicForm.Api/Models/FormRecord.cs`](api/DynamicForm.Api/Models/FormRecord.cs) | EF Core entity / table shape: `Id` (fixed at 1), `Name`, `Category`, `Priority`, `ExpiryDate` (`DateOnly?`), `ExpiryTimeUtc` (`TimeOnly?`). |
| Backend | [`api/DynamicForm.Api/Data/AppDbContext.cs`](api/DynamicForm.Api/Data/AppDbContext.cs) | EF Core `DbContext`; configures `Id` as never-generated so it stays `1`. |
| Backend | [`api/DynamicForm.Api/Program.cs`](api/DynamicForm.Api/Program.cs) | DI composition: controllers, `AppDbContext` (SQL Server), Swagger, CORS for `http://localhost:5173`, runs migrations on startup. |
| Frontend types | [`web/src/types/formConfig.ts`](web/src/types/formConfig.ts) | `FormField` (static field metadata) and `DynamicFieldConfig` (`label`, `title`, `type`, `format`, `required`, `default`) that mirror `form-config.json`. |
| Frontend types | [`web/src/types/formRecord.ts`](web/src/types/formRecord.ts) | `FormRecord`/`DynamicFieldValue` (GET/PUT response shape), `SaveRecordPayload`/`SaveDynamicField` (PUT request shape), `FormValues` (flat form state). |
| Frontend | [`web/src/api/formApi.ts`](web/src/api/formApi.ts) | `getConfig()`, `getRecord()` (null on 404), `saveRecord()` — all raw `fetch` calls against `VITE_API_URL`. |
| Frontend | [`web/src/formValues.ts`](web/src/formValues.ts) | `buildInitialValues()` merges config defaults with a loaded record into flat `FormValues`. `toSavePayload()` turns `FormValues` back into the `SaveRecordPayload` shape the API expects. |
| Frontend | [`web/src/App.tsx`](web/src/App.tsx) | Page orchestration: reads `?static=`, loads config + record on mount, owns `values`/`saving`/`notice` state, wires `DynamicForm`. |
| Frontend | [`web/src/components/DynamicForm.tsx`](web/src/components/DynamicForm.tsx) | Renders the 3 static fields explicitly (`TextField`/`ListField`/`OptionsField`, looked up from `config.fields` by key) and loops `config.dynamicFields` through `DynamicField` — only when not static. |
| Frontend | [`web/src/components/DynamicField.tsx`](web/src/components/DynamicField.tsx) | The reusable renderer for one dynamic field: picks an `<input>` based on `type`/`format`; unknown `type` renders nothing (no crash). |
| Frontend | [`web/src/components/TextField.tsx`](web/src/components/TextField.tsx), [`ListField.tsx`](web/src/components/ListField.tsx), [`OptionsField.tsx`](web/src/components/OptionsField.tsx) | Renderers for the static `text`/`list`/`options` field types. |
| Frontend | [`web/src/components/fieldProps.ts`](web/src/components/fieldProps.ts) | Shared `FieldProps` contract (`field`, `value`, `onChange`) used by the three static field components. |
| Frontend | [`web/src/main.tsx`](web/src/main.tsx) | React entry point; mounts `<App />`. |

## 3. Step-by-step walkthrough (practical example)

Example scenario: the user opens the page in **dynamic mode** (`?static=false`), a record already
exists, they change the expiry date/time, and save.

### Step 1 — Page load, `App.tsx` mounts

`App.tsx` reads the URL once at module scope:

```ts
const isStatic = new URLSearchParams(window.location.search).get('static') !== 'false'
```

Only the exact string `"false"` flips to dynamic mode; anything else (including a missing
parameter) is static. For `?static=false`, `isStatic = false`.

On mount, a `useEffect` runs `load()`, which calls `getConfig()` then `getRecord()` in sequence.

### Step 2 — `GET /api/config`

`formApi.ts` → `fetch('{VITE_API_URL}/api/config')` → `ConfigController.Get()` reads and returns
`Config/form-config.json` verbatim (no DTO, no transformation):

```json
{
  "fields": [
    { "key": "name", "label": "Name", "type": "text", "required": true, "default": "" },
    { "key": "category", "label": "Category", "type": "list", "required": true, "default": "General", "options": ["General", "Finance", "Operations"] },
    { "key": "priority", "label": "Priority", "type": "options", "required": true, "default": "Medium", "options": ["Low", "Medium", "High"] }
  ],
  "dynamicFields": [
    { "label": "expiryDate", "title": "Expiry date", "type": "Calander", "format": "yyyy-mm-dd", "required": false, "default": null },
    { "label": "expiryTime", "title": "Expiry time (UTC)", "type": "input", "format": "hh-mm-ss", "required": false, "default": null }
  ]
}
```

- `fields` describes the 3 static fields that `DynamicForm` renders by name (`name`, `category`,
  `priority`): label text, input `type` (`text`/`list`/`options`), `required`, `default`, and
  `options` for selects/radios.
- `dynamicFields` describes everything rendered by `DynamicField`: `label` (also the key used to
  correlate with the API record's `dynamicFields[].label` and as the React form-state key),
  `title` (display text), `type` (which input `DynamicField` renders), `format` (how to interpret
  the value), `required`, `default`.

### Step 3 — `GET /api/record`

`RecordController.Get()` looks up the single row (`Id = 1`) via `db.FormRecords.FindAsync(1)`.
If found, `record.ToDto()` (in `FormRecordMapping`) builds the response:

```json
{
  "name": "Sreeram Kommarolu",
  "category": "General",
  "priority": "Medium",
  "dynamicFields": [
    { "label": "expiryDate", "type": "Calander", "value": "2026-11-20", "format": "yyyy-mm-dd" },
    { "label": "expiryTime", "type": "input", "value": "20:41:00", "format": "hh-mm-ss" }
  ]
}
```

If no row exists yet, the controller returns `404 Not Found`, and `formApi.ts`'s `getRecord()`
turns that into `null` (not an error) for `App.tsx` to handle.

### Step 4 — Building the initial form state

`App.tsx` calls `buildInitialValues(config, record)` ([`formValues.ts`](web/src/formValues.ts)):

- Static fields: `values.name/category/priority` = the record's value if a record exists,
  otherwise the matching `config.fields[].default`.
- Dynamic fields: for each entry in `config.dynamicFields`, look up a same-`label` entry in
  `record.dynamicFields` (if a record exists) and use its `value`; if there's no record yet, use
  `config.dynamicFields[].default`. `null`/missing becomes `''` so inputs stay controlled.

For the example record above, this produces:

```ts
{
  name: 'Sreeram Kommarolu',
  category: 'General',
  priority: 'Medium',
  expiryDate: '2026-11-20',
  expiryTime: '20:41:00',
}
```

`App.tsx` then stores this in `values` state and `config` in `config` state, which triggers the
first real render of `DynamicForm`.

### Step 5 — Rendering: static fields

`DynamicForm.tsx` looks up the static field definitions by key directly from `config.fields`
(`name`, `category`, `priority`) and renders each with its dedicated component — **not** a generic
loop over an array of arbitrary fields:

```tsx
{nameField && <TextField field={nameField} value={values.name ?? ''} onChange={onChange} />}
{categoryField && <ListField field={categoryField} value={values.category ?? ''} onChange={onChange} />}
{priorityField && <OptionsField field={priorityField} value={values.priority ?? ''} onChange={onChange} />}
```

- `TextField` → `<input type="text">` for Name.
- `ListField` → `<select>` populated from `categoryField.options` for Category.
- `OptionsField` → a `<fieldset>` of radio buttons from `priorityField.options` for Priority.

### Step 6 — Rendering: dynamic fields

Only when `!isStatic`, `DynamicForm` maps `config.dynamicFields` through `DynamicField`:

```tsx
{!isStatic &&
  config.dynamicFields.map((field) => (
    <DynamicField key={field.label} field={field} value={values[field.label] ?? ''} onChange={onChange} />
  ))}
```

Inside `DynamicField.tsx`, the `type` (and, for `"input"`, the `format`) selects the control:

| Config `type` | Config `format` | Rendered control |
|---|---|---|
| `"Calander"` | `"yyyy-mm-dd"` | `<input type="date">` |
| `"input"` | contains `"hh"` (e.g. `"hh-mm-ss"`) | `<input type="time" step="1">` (keeps seconds) |
| `"input"` | anything else | `<input type="text">` |
| anything else | — | nothing rendered (`default: return null`) — unknown types never crash the form |

This is how `expiryDate` becomes a date picker and `expiryTime` becomes a time input that retains
seconds (`20:41:00`, not truncated to `20:41`), purely from the backend-supplied `type`/`format` —
no field-specific code exists in React for either one.

In **static mode** (`?static=true` or no param), this whole block is skipped, so Expiry date/time
never appear, regardless of what the record contains.

### Step 7 — User interaction

Every field calls the same `onChange(key, value)` handler (passed down from `App.tsx`):

```ts
function handleChange(key: string, value: string) {
  setNotice(null)
  setValues((current) => ({ ...current, [key]: value }))
}
```

`key` is `"name"`/`"category"`/`"priority"` for static fields, or the dynamic field's `label`
(e.g. `"expiryDate"`) for dynamic ones — both update the same flat `values` map.

### Step 8 — Save (`PUT /api/record`)

On submit, `App.tsx` calls:

```ts
const saved = await saveRecord(toSavePayload(values, config), isStatic)
```

`toSavePayload()` ([`formValues.ts`](web/src/formValues.ts)) builds the request body, turning empty
strings back into `null`:

```json
{
  "name": "Sreeram Kommarolu",
  "category": "General",
  "priority": "Medium",
  "dynamicFields": [
    { "label": "expiryDate", "value": "2027-01-15" },
    { "label": "expiryTime", "value": "09:05:30" }
  ]
}
```

`formApi.ts`'s `saveRecord()` sends `PUT {VITE_API_URL}/api/record?static=false` with that JSON
body (`static=true` when `isStatic` is true).

#### Backend: `RecordController.Put`

```csharp
var record = await db.FormRecords.FindAsync(FormRecord.SingleRecordId);
if (record is null)
{
    record = new FormRecord();
    db.FormRecords.Add(record);
}
dto.ApplyTo(record, includeExpiry: !isStatic);
await db.SaveChangesAsync();
return record.ToDto();
```

- If no row exists, one is created (`Id = 1` is the entity's default, always inserted as `1`).
- `ApplyTo()` ([`FormRecordMapping.cs`](api/DynamicForm.Api/Mapping/FormRecordMapping.cs)) **always**
  writes `Name`/`Category`/`Priority`. It only touches `ExpiryDate`/`ExpiryTimeUtc` when
  `includeExpiry` is true (i.e. `static=false`):
  - It finds the `dynamicFields` entries by `label` (`"expiryDate"`, `"expiryTime"`).
  - `DateOnly.TryParseExact(value, "yyyy-MM-dd", ...)` / `TimeOnly.TryParseExact(value, "HH:mm:ss", ...)`
    parse the string values (or leave `null` if the value is `null`/unparsable).
  - When `static=true`, this block is skipped entirely — whatever expiry values are already stored
    stay untouched, satisfying "static-mode saves must not overwrite stored expiry values."
  - When `static=false` and a dynamic field's `value` is `null`, the parse helpers return `null`,
    which clears that column — satisfying "dynamic-mode saves must update and clear expiry values."

### Step 9 — Database persistence

`db.SaveChangesAsync()` makes EF Core generate the `UPDATE`/`INSERT` against the single
`FormRecords` table (see migration [`20261111105841_InitialCreate.cs`](api/DynamicForm.Api/Data/Migrations/20261111105841_InitialCreate.cs)):

| Column | Type | Notes |
|---|---|---|
| `Id` | `int` (PK, never generated) | Always `1` |
| `Name` | `nvarchar(max)` | Required |
| `Category` | `nvarchar(max)` | Required |
| `Priority` | `nvarchar(max)` | Required |
| `ExpiryDate` | `date`, nullable | Maps to `DateOnly?` |
| `ExpiryTimeUtc` | `time`, nullable | Maps to `TimeOnly?`, stored as entered (UTC, no conversion) |

The connection string (`appsettings.json`) points at a local SQL Server instance
(`(localdb)\MSSQLLocalDB`, database `DynamicFormPrototype`). `Program.cs` runs
`Database.MigrateAsync()` on startup, so no manual migration step is needed locally.

### Step 10 — Response back to the browser

`record.ToDto()` reflects what was just persisted, returned as the `200 OK` body:

```json
{
  "name": "Sreeram Kommarolu",
  "category": "General",
  "priority": "Medium",
  "dynamicFields": [
    { "label": "expiryDate", "type": "Calander", "value": "2027-01-15", "format": "yyyy-mm-dd" },
    { "label": "expiryTime", "type": "input", "value": "09:05:30", "format": "hh-mm-ss" }
  ]
}
```

### Step 11 — UI updates after save

`App.tsx` calls `buildInitialValues(config, saved)` again with the API's response (not the
locally-typed values), so the form displays exactly what the server actually stored — in static
mode this re-displays the untouched, previously-saved expiry values even though the user never saw
those fields. A success notice ("Saved successfully.") is shown via the `notice` state.

### Step 12 — Reloading the page

A fresh page load repeats Steps 1–4: `GET /api/config` + `GET /api/record` are called again, and
`buildInitialValues` reconstructs the same `values` from the now-persisted row — this is how saved
values survive a reload.

## 4. Sequence diagram — full round trip

```mermaid
sequenceDiagram
    participant U as User (browser)
    participant App as App.tsx
    participant API as formApi.ts
    participant Cfg as ConfigController
    participant Rec as RecordController
    participant Map as FormRecordMapping
    participant DB as SQL Server

    U->>App: Load page (?static=false)
    App->>API: getConfig()
    API->>Cfg: GET /api/config
    Cfg-->>API: form-config.json (fields + dynamicFields)
    App->>API: getRecord()
    API->>Rec: GET /api/record
    Rec->>DB: FindAsync(Id=1)
    DB-->>Rec: FormRecord row (or none)
    Rec->>Map: record.ToDto()
    Map-->>Rec: FormRecordDto {name, category, priority, dynamicFields[]}
    Rec-->>API: 200 OK (or 404)
    API-->>App: FormRecord | null
    App->>App: buildInitialValues(config, record)
    App->>U: Render static fields + (if dynamic) DynamicField per config.dynamicFields

    U->>App: Edit Expiry date/time, click Save
    App->>App: toSavePayload(values, config)
    App->>API: saveRecord(payload, isStatic=false)
    API->>Rec: PUT /api/record?static=false
    Rec->>DB: FindAsync(Id=1) (or create new)
    Rec->>Map: dto.ApplyTo(record, includeExpiry=true)
    Map->>Map: parse expiryDate/expiryTime, update record
    Rec->>DB: SaveChangesAsync()
    Rec->>Map: record.ToDto()
    Rec-->>API: 200 OK FormRecordDto
    API-->>App: saved FormRecord
    App->>App: buildInitialValues(config, saved)
    App->>U: Re-render with persisted values + "Saved successfully."
```

## 5. Static vs. dynamic mode — summary

| URL | `isStatic` | Rendered fields | Save behaviour |
|---|---|---|---|
| `?static=true` or no param | `true` | Name, Category, Priority only | `expiryDate`/`expiryTime` in the request are ignored; stored values untouched |
| `?static=false` (exact lowercase) | `false` | Name, Category, Priority + every entry in `config.dynamicFields` | `expiryDate`/`expiryTime` are parsed and written, including clearing via `null` |

## 6. Known limitation (persistence)

The `dynamicFields` array in the API response/request is a **presentation/transport shape**, not a
schema-less store. Today it is backed by exactly two columns on `FormRecord`
(`ExpiryDate`, `ExpiryTimeUtc`), populated by `FormRecordMapping` matching on the fixed labels
`"expiryDate"` / `"expiryTime"`. Adding a genuinely new dynamic field (something beyond expiry
date/time) requires, in addition to a `form-config.json` entry:

1. A new column on [`FormRecord.cs`](api/DynamicForm.Api/Models/FormRecord.cs).
2. An EF Core migration (`dotnet ef migrations add ...`) and `Database.MigrateAsync()` on next
   startup.
3. A new case in [`FormRecordMapping.cs`](api/DynamicForm.Api/Mapping/FormRecordMapping.cs) (`ToDto`
   and `ApplyTo`) to read/write that column.

Only then would adding a matching `dynamicFields` entry in `form-config.json` with a `type`
`DynamicField.tsx` already understands (`"Calander"` or `"input"`) render it automatically, with no
other React changes.


---

## 7. Current enhancement flow — cascading category and conditional mandatory fields

This section documents the category-ID and conditional-validation implementation added after the original baseline flow in Sections 1–6. The earlier sections explain the original form behaviour; the routes and entities below describe the enhanced implementation on `feature/cascading-dropdowns-validation`.

### 7.1 Updated architecture

```mermaid
flowchart TD
    U[User] --> APP[React App.tsx]
    APP --> CONF[GET /api/v1/form-configurations]
    APP --> CATS[GET /api/v1/categories]
    APP --> REC[GET /api/v1/form-records/current]
    APP --> OPTS[GET /api/v1/categories/{id}/dependent-options]
    APP --> RULES[GET /api/v1/conditional-field-rules]
    APP --> SAVE[PUT /api/v1/form-records/current]
    CONF --> CFG[ConfigController]
    CATS --> CATCTRL[CategoriesController]
    OPTS --> CATCTRL
    RULES --> CFG
    REC --> RECORDCTRL[RecordController]
    SAVE --> RECORDCTRL
    CFG --> SQL[(SQL Server)]
    CATCTRL --> SQL
    RECORDCTRL --> SQL
```

### 7.2 New and changed files

| File | Responsibility |
|---|---|
| `api/DynamicForm.Api/Models/Category.cs` | Tenant-owned category master |
| `api/DynamicForm.Api/Models/CategoryDependentOption.cs` | Child option linked to a parent CategoryId |
| `api/DynamicForm.Api/Models/FormRecord.cs` | Adds CategoryId, CategoryDependentOptionId and StudentStatus while retaining Category text |
| `api/DynamicForm.Api/Models/DynamicFieldDependency.cs` | Adds nullable RequiredOverride to the existing visibility mapping |
| `api/DynamicForm.Api/Data/AppDbContext.cs` | Composite tenant-aware keys and foreign keys |
| `api/DynamicForm.Api/Data/Migrations/20261120130000_AddCascadingDropdownsAndRequiredOverrides.cs` | Adds and backfills category IDs, creates child options and adds required overrides |
| `api/DynamicForm.Api/Controllers/CategoriesController.cs` | Paginated category and dependent-option endpoints |
| `api/DynamicForm.Api/Controllers/ConfigController.cs` | Versioned configuration and conditional-rule endpoints |
| `api/DynamicForm.Api/Controllers/RecordController.cs` | Versioned read/save plus server-side parent/child and mandatory validation |
| `api/DynamicForm.Api/Middleware/CorrelationIdMiddleware.cs` | Adds a correlation ID response header and logging scope |
| `api/DynamicForm.Api/Middleware/TenantResolutionMiddleware.cs` | Resolves local tenant context and returns Problem Details on invalid tenant input |
| `web/src/api/formApi.ts` | Calls versioned API routes and consumes paginated collections |
| `web/src/components/DependentDropdown.tsx` | Reusable child dropdown renderer |
| `web/src/components/DynamicForm.tsx` | Renders configured static fields, dependent dropdown and current dynamic fields |
| `web/src/App.tsx` | Loads categories, restores child selection, handles parent changes, stale responses and save validation |
| `web/src/formValues.ts` | Maps category IDs and dependent-option IDs to/from form state |
| `database/Seed-CascadingDropdowns-ConditionalMandatory.sql` | Adds sample Designation and Organization Type definitions and conditional rules |

### 7.3 Initial page load

1. React calls `getConfig()`, `getRecord()` and `getCategories()`.
2. The configuration API returns static field metadata, dynamic field definitions and controlling field keys. Categories are loaded separately through the paginated categories resource.
3. The record API returns Name, Category display text, CategoryId, CategoryDependentOptionId, StudentStatus, Priority and saved dynamic field values.
4. The categories API returns active categories for the tenant using `page` and `limit`.
5. `buildInitialValues()` sets Category to the category ID for the select control, restores the dependent option ID and restores Student Status.
6. If a Category ID exists, React requests the corresponding dependent options and confirms that the saved child ID is still one of those options.
7. In dynamic mode, React requests rules for the current Category, Priority, Student Status and any populated dynamic controlling fields.
8. React renders all static fields and only the dynamic fields returned by matching rules.

### 7.4 Cascading dropdown interaction

Example: the user chooses Operations.

1. The Category select value is the category ID, not the display label.
2. `App.tsx.handleChange('category', newCategoryId)` updates the form state.
3. Before the network request starts, React clears `categoryDependentOptionId` and removes the old child options.
4. `getDependentOptions(categoryId)` calls `GET /api/v1/categories/{categoryId}/dependent-options?page=1&limit=100`.
5. `CategoriesController.GetDependentOptions` validates the tenant and parent category, filters active options by `TenantId` and `ParentCategoryId`, orders by DisplayOrder and returns pagination metadata.
6. React renders the returned labels in `DependentDropdown`.
7. If Category becomes empty, no option request is made; child options and selection remain cleared and the child dropdown is disabled.
8. A request sequence number prevents a slow response for an earlier category from replacing the options for the current category.

### 7.5 Student status and mandatory rule interaction

Example: Student = No, Designation = Architect.

1. Student Status is stored in `FormRecords.StudentStatus` and is always visible.
2. React calls `GET /api/v1/conditional-field-rules?parentFieldKey=studentStatus&selectedValue=No&page=1&limit=100`.
3. The API normalizes the parent key to lowercase and finds the tenant's `DynamicFieldDependencies` where `ParentFieldKey=studentstatus`, `TriggerValue=No` and `IsActive=1`.
4. The rule returns the Designation field with effective Required = true.
5. The user selects Architect. React requests rules for `parentFieldKey=designation&selectedValue=Architect`.
6. The Organization Type field is returned with effective Required = true because `RequiredOverride=1`.
7. For Developer, the same Organization Type field is returned as optional because `RequiredOverride=0`.
8. Student = Yes has no employment field rule, so the employment fields are not rendered and cannot block Save.

### 7.6 Save and server validation

1. React validates every configured static field and every visible dynamic field whose effective Required value is true.
2. If values are missing, React displays the mandatory-fields warning and does not send a save request.
3. Otherwise it sends `PUT /api/v1/form-records/current?static=true|false` with CategoryId, CategoryDependentOptionId, StudentStatus, static values and currently visible dynamic values.
4. The backend resolves CategoryId under the current tenant. It also checks that CategoryDependentOptionId belongs to that category and tenant.
5. In dynamic mode, the backend evaluates active dependencies using Category, Priority, StudentStatus and submitted dynamic parent values.
6. It rejects submitted dynamic fields that do not apply to the current selection.
7. It checks all effective required fields and returns HTTP 422 Problem Details with field-keyed errors if any mandatory value is missing.
8. If valid, EF Core saves the FormRecord and its applicable DynamicFieldValues in one SaveChanges operation.
9. The mapping updates only submitted/applicable dynamic fields; hidden fields remain stored and are returned on the next GET.
10. The API returns the persisted record. React rebuilds the form state from that server response and displays the success message.

Static-mode saves still update static fields and category selections, but do not update DynamicFieldValues. This preserves the existing static-mode rule.

### 7.7 Current versioned API contract

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/form-configurations` | Configuration, dynamic field definitions, controlling keys and tenant categories |
| GET | `/api/v1/form-records/current` | Current tenant record |
| PUT | `/api/v1/form-records/current?static=true|false` | Save current tenant record |
| GET | `/api/v1/categories?page=1&limit=100` | Paginated category master |
| GET | `/api/v1/categories/{parentCategoryId}/dependent-options?page=1&limit=100` | Paginated child options |
| GET | `/api/v1/conditional-field-rules?parentFieldKey=...&selectedValue=...&page=1&limit=100` | Paginated matching visibility/required rules |

Errors use Problem Details and a machine-readable `code`. Important semantic errors include `CATEGORY_NOT_FOUND`, `DEPENDENT_OPTION_PARENT_MISMATCH`, `FIELD_NOT_APPLICABLE`, `VALIDATION_FAILED` and `CONFLICTING_FIELD_RULES`.

### 7.8 Local setup and seed sequence

1. Run the API once. `Program.cs` calls `Database.MigrateAsync()`, applying the category/dependent-option migration.
2. The migration seeds the standard sample categories and child options for tenants 1 and 2, and also creates category records for tenants already represented in FormRecords or DynamicFieldDefinitions.
3. Run `database/Seed-ConditionalFieldVisibility-Sample.sql` for the tenant being tested if the base dynamic field definitions and Category/Priority dependencies have not already been seeded.
4. Run `database/Seed-CascadingDropdowns-ConditionalMandatory.sql` for the same tenant. It ensures the sample Categories and child options exist for that tenant, then creates Designation, Organization Type and the Student Status/Designation rule rows.
5. Start React with the same `VITE_TENANT_ID` value used by the SQL seed scripts.

### 7.9 Important implementation notes

- The Category text value remains in FormRecords for compatibility; CategoryId is the relational identifier.
- The cascading dependent dropdown is rendered in both static and dynamic page modes.
- Dynamic fields remain hidden in static mode, preserving the original meaning of the `static` query parameter.
- `DynamicFieldDependencies.RequiredOverride` reuses the existing dependency table; no separate validation-rule table is required.
- The SQL sample script currently seeds employment conditional rules for TenantId 2 by default. Change its `@TenantId` before running it for another tenant.
- Authentication/authorization, caching, rate limiting and advanced architecture patterns remain out of scope.
