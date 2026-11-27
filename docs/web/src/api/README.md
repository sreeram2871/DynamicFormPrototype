# Phase 11 — Frontend API integration

Baseline: `3f6865ddeda02cd9ae4ee70b4e32df65b6f79c8a`. Branch: `refactor/phase-11-frontend-api`.

## Scope
Only web/src/api/formApi.ts is in this module. Reviewed the client, frontend call sites, types and gateway routing/proxy implementation. Six whitespace-only edits and two Markdown files. No gateway/backend, metadata, React orchestration, utilities, configuration, dependency or lockfile changes.

[File-level guide](formApi.ts.md)

## Existing flow
Browser form state → formApi helpers → request adds X-Tenant-Id and redirect:error → Gateway route/code lookup → API Master target validation and forwarding → Business API → status/body → requestJson/getRecord/readApiError → caller state or validation messages.

## Local verification
From repository root:
```powershell
git diff 3f6865ddeda02cd9ae4ee70b4e32df65b6f79c8a HEAD -- web/src/api
cd web
npm ci
npm run build
npm run lint
node --test tests/*.test.mjs
```
npm ci only if needed; use existing lockfile and compatible Node. Existing tests cover utilities, not an exhaustive HTTP transport suite. Compare baseline/branch with equivalent configuration, gateway routes and isolated verification DB. No new migration, seed script or package required. Backend startup still runs existing migrations.

| ID | Scenario | Expected existing behavior |
|---|---|---|
| API-01 | Build and lint | Same result as baseline |
| API-02 | Config retrieval | GET_FORM_CONFIG, raw metadata |
| API-03 | Tenant header and gateway URL | Existing VITE settings/defaults |
| API-04 | Conditional rule pagination | All pages accumulated in existing order |
| API-05 | Category options | Numeric IDs normalized to string |
| API-06 | Dependent options and legacy aliases | Correct bound parentCategoryId |
| API-07 | Missing/invalid mapping or unsupported method/code | Same local errors |
| API-08 | Missing parent binding/reserved parameter | Same local error messages |
| API-09 | Malformed/duplicate configured options | Same response validation |
| API-10 | Configured pagination empty, incomplete, inconsistent, cap | Same results/errors |
| API-11 | Record 404 and other error statuses | null or existing ApiError |
| API-12 | Static/dynamic save | PUT FORM_SAVE?static=true/false, same JSON |
| API-13 | Server validation 400/422 | Same ApiError status, problem and message precedence |
| API-14 | Invalid/non-JSON problem body | Existing HTTP-suffixed fallback |
| API-15 | Network failure/redirect | Existing transport error |
| API-16 | Gateway correlation, mapping and tenant isolation | Existing gateway behavior |

Use controlled mocked responses for malformed pagination/1000-page cap rather than flooding live server. No runtime build, lint, HTTP or database tests executed here. Stop after Phase 11; await approval before merge or Phase 12.
