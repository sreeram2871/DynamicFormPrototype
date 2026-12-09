# TR-08 verification checklist
All build/browser/database checks are pending unless separately evidenced. Run against isolated test data.

| Area | Acceptance scenario |
|---|---|
| Baseline | Original Vite install/build/lint and existing frontend tests; API/Gateway builds and backend tests |
| Core | Webpack configuration tests; both entry pages build; normal form never requests project metadata or remotes |
| Loader | Concurrent requests load script once; missing module/export; invalid origin/path; remote offline; version conflict requires reload |
| Metadata | Reject wrong tenant, invalid contract version and duplicate codes; null configuration yields core only |
| SQL | Seed twice; no duplicate rows; active project unique; tenant 2 PNG, tenant 3 Customer B, tenant 1 null |
| Components | Metadata-selected welcome and discount render; remote render failure displays fallback |
| Methods | 10000 Retail gives 1000/9000; Distributor gives 1500/8500; invalid input rejected; rapid updates retain newest result |
| Context | Form values and triggering event reach method; unapproved updates rejected |
| Validation | With otherwise valid core fields, name AB blocks save in extension mode; valid name permits existing multipart save |
| Navigation | Approval panel opens, publishes approval event; back retains form draft |
| Events | Approval status appears; subscriptions cleaned up; no database side effect |
| Tenant simulation | Switch tenants with reload; correct metadata requested; normal URL unchanged; explicitly no security claim |
| Publishing | Build/publish projects separately, activate versioned paths, compare core hashes, reload and roll back |
| Regression | TR-01–05 dynamic API, validation, components, grid, persistence; Gateway; TR-06 streaming; TR-07 attachments |

Known limitations: project rule is client-only, tenant selection is not authorization, remote assets are public on local servers, synthetic draft/approval is not persisted, no enterprise monitoring. Build and lockfile verification require npm access; SQL and .NET tests require local environment.

## Phase 18 UI refinement acceptance (pending live verification)
- Normal Webpack URL resolves configured tenant without query flags or test links.
- Run Update-TR08-BusinessUI.sql twice; one CustomerSummary row and correct placements.
- PNG Order details appears before Save; no welcome/debug labels or outside-form panel.
- Approval navigation retains form values, pending attachments and grids; return to form.
- Customer B summary reflects current core values; tenant 1 has no project sections.
- Stop remote, inspect one section-level error and console cause; restart and retry without losing draft.
- Metadata failure prevents save; retry restores configuration; missing remote validator blocks save.
- Rebuild host/remote and verify initial/chunk URLs never incorrectly repeat assets/.
- Verify original Vite workflow and all TR-01 through TR-07 behavior.

## Phase 19 acceptance
- Apply the extensibility metadata upgrade twice; no duplicate method records.
- Default order totals appear after onLoad; onChange and Recalculate onClick update totals; beforeSave blocks invalid name; afterSave refreshes totals without undoing the saved record.
- Remote subscription receives form:saved and form:valuesChanged and cleans up on unmount.
- Reject undeclared draft fields, duplicate definitions, disallowed updates and collisions with existing core values; test a different project field name without host edits.
- Rapid edits retain latest applicable calculation; review status resets on edits and save.
- Distinguish retryable script errors from initialization/version conflicts requiring reload.
- Register/publish PNG 1.1.0, activate it independently, roll back to 1.0.0; Customer B and core hashes unchanged.
- Confirm all dependency lockfiles, full builds and existing TR regression before merge. No runtime pass claimed by this checklist.

### Startup recovery hotfix
- With valid metadata but remote offline during onLoad, retain core form and draft values; show actionable startup failure; block Save.
- Start remote and retry initialization; verify totals and Save become available without losing draft edits.
- Reject incompatible container with explicit reload action and warning; metadata/draft conflicts still block Save.
