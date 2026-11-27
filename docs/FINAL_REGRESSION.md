# Phase 17 — Final regression plan (not executed)

Use a clean updated master and isolated verification SQL Server database. Record commit, .NET/Node versions, configuration, tenant fixtures and results. Do not run seed scripts or migrations against shared data unintentionally. Existing startup runs pending migrations; use equivalent database state for baseline and current comparisons.

## Stage A — build and automated checks
A01 business API build; A02 gateway build; A03 npm ci (if needed) and npm run build; A04 npm run lint; A05 node --test tests/*.test.mjs. Existing six Node test files contain 29 declared test cases; actual pass count must come from execution. Record warnings/errors and do not silently fix them in this phase.

## Stage B — database and gateway
B01 verify migration history and model schema on isolated DB; B02 inspect API Master six codes per test tenant and allowed origin; B03 valid config request; B04 missing/invalid tenant; B05 invalid/unknown/inactive API code; B06 invalid path/query parameter; B07 upstream unavailable/timeout/redirect with controlled fixture; B08 correlation and no-store, status/body forwarding; B09 verify tenant isolation using two configured tenants. Restore any temporary fixture changes.

## Stage C — business API and frontend
C01 static load and save; C02 dynamic load and save; C03 category cascade Finance/Operations and reset child; C04 priority and category conditional visibility; C05 student Yes/No and designation Architect/Developer/Other required overrides; C06 hidden dynamic value retention after save/reload; C07 invalid required fields and exact checkbox true; C08 invalid category/child and nonapplicable/invalid dynamic option; C09 conflicting rule fixture; C10 grid required and child mandatory validation; C11 Add/Edit/Cancel/Escape/View/Delete confirmation; C12 stable row ID/order and save/reload, no DB write before main save; C13 optional standalone component isolation and API-backed child fixtures; C14 duplicate/cross-grid IDs and 100 row cap via controlled fixture; C15 rapid parent changes and stale responses; C16 network errors, retry and save guards; C17 server validation mapping and focus; C18 missing record/new 201 and existing 200; C19 mobile layout and keyboard focus; C20 legacy direct route aliases.

## Evidence template
| ID | Expected | Actual | Pass/Fail/Blocked | Evidence |
|---|---|---|---|---|
| | | | Pending | |

Compare current behavior to approved baseline; distinguish pre-existing defects from regressions. All checks currently pending. No test, SQL write, deployment or runtime verification was executed by documentation phase.
