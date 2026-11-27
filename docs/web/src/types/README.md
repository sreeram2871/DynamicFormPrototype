# Phase 10 — Frontend TypeScript types

Baseline: `75f32f0aab2ab21878f4f88ae5f7e8803c99af19`. Branch: `refactor/phase-10-frontend-types`.

## Scope
All six web/src/types files reviewed against backend DTO declarations and inspected API/utility consumers. Three files receive whitespace-only edits, three remain unchanged. No API functions, React components, utilities, hooks, dependencies, configuration, DTOs or backend modified. Types declared elsewhere (e.g. dynamicOptions.OptionsState and components/fieldProps.ts) stay in their respective later phases.

| File | Guide |
|---|---|
| componentConfig.ts | [Documentation](componentConfig.ts.md) |
| formConfig.ts | [Documentation](formConfig.ts.md) |
| formRecord.ts | [Documentation](formRecord.ts.md) |
| gridConfig.ts | [Documentation](gridConfig.ts.md) |
| gridRecord.ts | [Documentation](gridRecord.ts.md) |
| validation.ts | [Documentation](validation.ts.md) |

## Contract flow
Backend JSON → formApi typed transport → RawFormConfig/FormRecord → metadata/value normalization → FormConfig/FormValues/GridValues → validation and save payload → backend. Type-only imports and interfaces are erased; TypeScript types alone do not validate data. Existing optionality differences with C# DTOs intentionally preserved.

## Local verification
From repository root:
```powershell
git diff 75f32f0aab2ab21878f4f88ae5f7e8803c99af19 HEAD -- web/src/types
cd web
npm ci
npm run build
npm run lint
node --test tests/*.test.mjs
```
Use compatible Node version and existing lockfile; npm ci installs locked dependencies. build runs tsc -b && vite build. Tests are direct Node test files; package.json has no test script. No install, build, lint or test execution performed here.

| ID | Scenario | Expected |
|---|---|---|
| TY-01 | TypeScript and Vite build | Same successful compilation as baseline |
| TY-02 | Lint | No new findings |
| TY-03 | Existing Node utility tests | Same results |
| TY-04 | Config retrieval and resolution | Same raw and normalized metadata |
| TY-05 | Record load / no record | Same nullable and optional handling |
| TY-06 | Save payload / grid rows | Same JSON keys, nulls, optional collections, row order |
| TY-07 | API option load and dependent fields | Same number/string mapping and metadata contracts |
| TY-08 | Validation and Problem Details | Same error mapping and optional members |

No new package, lockfile, API contract or runtime behavior change intended. Stop after Phase 10 for approval; no merge or Phase 11 started.
