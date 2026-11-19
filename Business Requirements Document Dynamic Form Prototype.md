# Business Requirements Document: Dynamic Form Prototype

Draft v0.1 · 11 November 2026 · Local prototype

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
