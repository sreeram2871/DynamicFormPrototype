# Phase 9 — Business API configuration and startup

Baseline: `9d608944c0a80536d33c3c444e1ca4f640e0e69b`. Branch: `refactor/phase-9-backend-configuration-startup`.

## Scope and decisions
Six source/configuration files reviewed. Program.cs receives three formatting-only changes. The five configuration/project files remain byte-for-byte identical. Gateway startup already reviewed in Phase 1; remaining SQL/test/frontend configuration is reserved for later phases.

| File | Documentation |
|---|---|
| Program.cs | [Guide](Program.cs.md) |
| DynamicForm.Api.csproj | [Guide](DynamicForm.Api.csproj.md) |
| appsettings.json | [Guide](appsettings.json.md) |
| appsettings.Development.json | [Guide](appsettings.Development.json.md) |
| Properties/launchSettings.json | [Guide](Properties/launchSettings.json.md) |
| Config/form-config.json | [Guide](Config/form-config.json.md) |

## Verification
From repository root:
```powershell
git diff 9d608944c0a80536d33c3c444e1ca4f640e0e69b HEAD -- api/DynamicForm.Api
dotnet build api/DynamicForm.Api/DynamicForm.Api.csproj
```
Expected diff: only service-registration whitespace in Program.cs. Build/runtime not executed here. Compare baseline and branch under identical restored package versions and resolved configuration. No dependency upgrade, new migration, seed script or DB schema change is required. Startup still applies existing pending migrations: use an isolated verification connection; do not run against production/shared data simply to check this phase.

| ID | Check | Expected existing behavior |
|---|---|---|
| ST-01 | Build | Success with equivalent restored dependencies |
| ST-02 | HTTP launch profile | Local HTTP port 5196 in Development |
| ST-03 | HTTPS profile (certificate available) | HTTPS 7223 and HTTP 5196 |
| ST-04 | Resolved DefaultConnection | Same provider and effective connection under identical overrides |
| ST-05 | Startup migration on isolated DB | Same pending migration behavior and history |
| ST-06 | Development Swagger | Existing JSON/UI served |
| ST-07 | Non-Development Swagger | Not registered by Program.cs |
| ST-08 | CORS preflight for http://localhost:5173 | Same configured origin/method/header policy |
| ST-09 | Unconfigured origin | No new allowed CORS origin |
| ST-10 | Missing tenant and correlation handling | Same middleware behavior |
| ST-11 | Invalid model binding | Existing 400 REQUEST_VALIDATION_FAILED where model validation applies |
| ST-12 | Full config and conditional rules | Same fields, options, controlling keys and definitions |
| ST-13 | Required addresses grid and child validation | Same save behavior |
| ST-14 | Gateway-forwarded request | Same direct business API target and response |

No runtime build, startup, DB operations or HTTP tests executed. Static verification follows commit. Await user review before merge or Phase 10.
