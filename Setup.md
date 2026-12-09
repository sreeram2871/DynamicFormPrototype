# Dynamic Form Prototype — Local setup

Windows / PowerShell instructions. Use authorized local development tooling and an isolated SQL Server database.

## Prerequisites
Git, .NET 10 SDK, compatible Node.js/npm for locked Vite dependencies, SQL Server or LocalDB, SSMS, VS Code or Visual Studio; Postman optional. Check:
```powershell
git --version
dotnet --list-sdks
node --version
npm --version
```

## Obtain source
```powershell
git clone https://github.com/sreeram2871/DynamicFormPrototype.git
cd DynamicFormPrototype
git switch master
git pull --ff-only origin master
```
For an existing clone, check git status before switching; do not discard local changes. For a ZIP copy, extract and open the project root; Git commands require an actual clone.

## Configure database
Both API projects must target the same intended SQL Server database. Set ConnectionStrings__DefaultConnection in each backend terminal or approved local settings. Example for Windows LocalDB (adapt server/database to your environment):
```powershell
$env:ConnectionStrings__DefaultConnection = 'Server=(localdb)\MSSQLLocalDB;Database=DynamicForm_MigrationVerification;Trusted_Connection=True;TrustServerCertificate=True'
```
Do not commit credentials. Business API startup applies migrations automatically; use an isolated database. Start it first, then inspect migration history and run needed fixture scripts in SSMS after reviewing their contents. Seed conditional visibility and cascading/mandatory sample data if required, then database/Seed-ApiMaster.sql. Run database/Verify-TR06.sql to confirm standalone upload mappings; verify FORM_SAVE_WITH_FILES, FILE_VIEW and FILE_DOWNLOAD are active for the selected tenant and migration 20261203160000_AddFormAttachments is applied. Seeds insert missing mappings rather than repairing existing rows. See [Database.md](Database.md).

## Start applications
Terminal 1 (from root):
```powershell
dotnet run --project api/DynamicForm.Api --launch-profile http
```
Terminal 2 (same intended DB connection):
```powershell
dotnet run --project api/DynamicForm.Gateway --launch-profile http
```
Terminal 3:
```powershell
cd web
npm ci
npm run dev
```
Default ports: business 5196, gateway 5296, UI 5173. Verify actual listening URLs. Open http://localhost:5173 for static or http://localhost:5173/?static=false for dynamic mode. Development Swagger is on business API /swagger when enabled.

Frontend optional environment variables: VITE_GATEWAY_URL (http://localhost:5296), VITE_TENANT_ID (2). Restart Vite after changes. Gateway:AllowedOrigins must include approved business origin and Gateway:FrontendOrigin must match UI origin. FileStreaming defaults: business MaxFileBytes 52428800, MaxRequestBytes 53477376; gateway MaxRequestBytes 53477376 and UploadTimeoutSeconds 120. Align frontend default file limit if changed.

## TR-08 Phase 1 — optional Webpack core build

The existing Vite commands above remain the default. Phase 1 adds a parallel
Webpack build of the same React application; no remote, database migration,
authentication or business logic is introduced. Use the same compatible Node
version and existing backend/database configuration.

From `web/`:

```powershell
npm ci
npm run setup:core
npm run test:core-config
npm run build:core
npm run dev:core
```

Stop Vite before starting Webpack: both use `http://localhost:5173` so the
Gateway's existing CORS origin remains valid. Verify both static and dynamic
mode, and stop the Webpack dev server before switching back to `npm run dev`.
Webpack outputs to `web/dist-core`; Vite still outputs to `web/dist`.
For a production-output smoke test, stop the dev server and run
`npx serve dist-core -l 5173` from `web/` with the API/Gateway still running.

The original `VITE_GATEWAY_URL` and `VITE_TENANT_ID` settings and their
existing defaults are preserved. Webpack reads the corresponding Vite .env
files at build/start time and injects only those two public values. These
settings are not credentials or an authentication mechanism.

Webpack dependencies live in `web/webpack-tools` so the original Vite lockfile
and `npm ci` workflow are unaffected. The first successful
`npm run setup:core` generates `web/webpack-tools/package-lock.json`; review
and commit that lockfile to the feature branch before phase acceptance. The
transitive dependency lock and full builds are pending until an npm-enabled
environment is available. Subsequently use `npm ci --prefix webpack-tools`
for repeatable Webpack installs.

## TR-08 Phase 2 — independent PNG project preview

Phase 2 introduces a standalone React/TypeScript project at `projects/PNG`.
It owns its component, sample method, dependencies and Webpack configuration.
Its preview uses local imports only; Phase 3 will configure Module Federation,
`remoteEntry.js` and host consumption. No core, Gateway or SQL Server changes
are required to run this preview.

From the repository root:

```powershell
cd projects/PNG
npm install
npm test
npm run build
npm run dev
```

Open http://localhost:3001. The welcome component should render; entering
100 and clicking Execute project method should show 200. Check zero, negative
and decimal values, an empty input and a value whose doubled result overflows.
The core may run separately on port 5173, but it is not needed for this check.
The production output is `projects/PNG/dist`. Stop the preview dev server
before serving that output on the same port (for example, `npx serve dist -l 3001`).

The initial npm install must generate and verify the independent
`projects/PNG/package-lock.json`; review and commit it on the feature branch
before phase acceptance, then use `npm ci` for reproducible installs. React,
React DOM and TypeScript are aligned to the versions in the core's existing
lockfile. Webpack dependency ranges still require registry/install validation.
The preview is synthetic and has no authentication or real customer data.

## TR-08 Phase 3 — local Module Federation connection

Phase 3 exposes the existing PNG component and method as
`./WelcomeComponent` and `./SampleMethods` from the `pngProject` container.
The core Webpack build has a separate `federation-demo.html` entry; the
ordinary form and the Vite workflow remain unchanged. This local-only demo
uses the fixed mapping `pngProject@http://localhost:3001/remoteEntry.js`.
Runtime metadata resolution replaces the mapping in Phase 4.

In terminal 1, from the repository root:

```powershell
cd projects/PNG
npm install
npm test
npm run build
npm run dev
```

In terminal 2, from the repository root:

```powershell
cd web
npm ci
npm run setup:core
npm run test:core-config
npm run build:core
npm run dev:core
```

Stop any Vite server before starting Webpack on port 5173. Open
http://localhost:3001/remoteEntry.js and confirm it returns JavaScript.
Open http://localhost:5173/federation-demo.html, click Load P&G component,
then Execute P&G method with input 100 and verify 200. With DevTools Network
open and cache disabled, reload the demo and confirm the first remote
action fetches remoteEntry.js and a module chunk from port 3001; repeated
invocation should reuse loaded modules. The demo needs no backend.
Stop the remote, reload the demo and verify an explicit error on remote
loading; the normal form should still operate with its usual backend.
Restart the remote and reload the demo to retry. The standalone PNG
preview remains available at http://localhost:3001/.

For production-output smoke testing, stop both dev servers and serve
`projects/PNG/dist` at port 3001 and `web/dist-core` at port 5173, then open
the same demo URL. This is not a production deployment or authorization
mechanism: remote assets and synthetic inputs are local only. Both build
tool lockfiles, actual compilation and browser checks must be verified
before acceptance. Do not expose this development mapping to real tenants.

## TR-07 local storage
LocalFileStorageService stages bytes under DummyUploads/.staging, using a pooled 64 KiB buffer, counting and hashing SHA-256 while writing. It sanitizes names, checks path containment and reparse points, classifies preview MIME, and promotes files to Tenant_<tenant>/Record_<record>/<generated-id> with a safe extension (.bin for other formats). Root is FileStorage:RootPath relative to API content root unless absolute. DummyUploads is runtime-generated and Git-ignored; not a source folder. FormAttachments stores metadata, not bytes.

Check the business API startup Content root path. In PowerShell from the correct clone, after a successful attachment save:
```powershell
Get-ChildItem .\api\DynamicForm.Api\DummyUploads -Recurse -File
```
Use FileStorage__RootPath to override the root if needed; do not move or delete existing referenced files casually. TR-07 defaults: 50 MiB per file, five attachments per record, 252 MiB combined request, 512 KiB per JSON metadata section, 300 seconds gateway combined-upload and retrieval timeout. The gateway combined limits are configurable under FileStorage; business size limits are constants. TR-06 limits remain separate.

## Build and tests
From root:
```powershell
dotnet build api/DynamicForm.Api
dotnet build api/DynamicForm.Gateway
dotnet build tests/StreamingProbe
dotnet test tests/DynamicForm.Api.Tests --filter "FullyQualifiedName~FileStreamServiceTests"
dotnet test tests/DynamicForm.Api.Tests --filter "FullyQualifiedName~AttachmentStorageTests"
cd web
npm ci
npm run build
npm run lint
node --experimental-strip-types --test tests/*.test.mjs
cd ..
```
With both APIs running and mappings seeded:
```powershell
$env:TR06_GATEWAY_URL = 'http://localhost:5296'
$env:TR06_BUSINESS_URL = 'http://localhost:5196'
$env:TR06_TENANT = '2'
dotnet test tests/DynamicForm.Api.Tests --filter "FullyQualifiedName~FileUploadHttpTests"
```
Live tests intentionally require configured URLs; do not interpret a missing environment as a pass. Use [docs/FINAL_REGRESSION.md](docs/FINAL_REGRESSION.md) for full UI, SQL, gateway, security and streaming verification.

TR-07 live test requires a valid baseline record on a disposable tenant with one free attachment slot and a second tenant with mappings. It modifies test data; never run on production.
```powershell
$env:TR07_GATEWAY_URL = 'http://localhost:5296'
$env:TR07_TENANT = '2'
$env:TR07_OTHER_TENANT = '1'
dotnet test tests/DynamicForm.Api.Tests --filter "FullyQualifiedName~AttachmentHttpTests"
```
Offline suite: exclude both live HTTP test classes. Record actual results.

## Troubleshooting
| Symptom | Check |
|---|---|
| SDK/build error | .NET 10 installation, actual error and correct commit |
| SQL connection failure | Server instance, connection string in each process, intended database |
| Gateway 404 | Tenant/code/method/active mapping and seed |
| Gateway 502 | Business process, target URL, exact allowed origin |
| Gateway 503 | Routing database access |
| Browser CORS/network error | UI origin, gateway port, configured environment |
| Upload rejected | Empty/oversized file, correct form-data key or raw media type, aligned limits |
Do not modify shared database settings to diagnose a local test. Record actual outputs and restore temporary fixtures.

## TR-08 — Micro-frontend prototype (feature branch)
The core Webpack build supports optional runtime project extensions at `/?extensions=1&demoTenant=2` (add `&static=false` for dynamic mode). Normal URLs and Vite retain the existing workflow. The development-only project endpoint reads active tenant metadata via GET_PROJECT_CONFIG, using the existing tenant header. Tenant selection is a simulation, not authentication. The remote JavaScript is trusted and public on the local development servers; no cross-tenant asset authorization is implemented. Use synthetic data and an isolated database only.

The runtime loader validates the configured entry URL, caches scripts/containers/modules, initializes the Webpack default share scope and resolves exports. Project components and pages are selected by metadata. Configured onChange methods receive a frozen snapshot of core and synthetic draft values; only discountAmount and netAmount may be returned as draft updates. A revision guard ignores stale calculation results. Configured beforeSave methods run after existing validation and before the unchanged multipart save call. The extra client rule is not server-enforced. Discount and approval are illustrative, not persisted. Project navigation is within the extension panel; switching the test tenant reloads the page and discards unsaved state. A form-instance CustomEvent bus emits change/save/calculation/approval events; subscribers are cleaned up. Advanced production monitoring and performance work are deferred.

### Local setup and verification
1. Run the existing business migrations and seed scripts in a test database, then execute `database/Seed-TR08-Projects.sql` in SSMS. Verify with `database/Verify-TR08.sql`. No EF migration is added for these prototype tables.
2. In separate terminals install and start the existing API and Gateway as above. In `web`, run `npm ci`, `npm run setup:core`, `npm run test:core-config`, `npm run build:core`, `npm run dev:core`. In each of `projects/PNG` and `projects/Customer_B`, run `npm install`, `npm test`, `npm run build`, `npm run dev` (ports 3001 and 3002). Do not run Vite and the core Webpack server on 5173 together. Review and commit the three new lockfiles once generated. The build and live checks remain pending.
3. Visit `http://localhost:5173/?extensions=1&demoTenant=2` and test discount, name validation, approval and tenant switches. Tenant 1 has no project; tenant 3 has Customer B (existing core fixture data must also be seeded for these tenants). The standalone federation demo remains at `/federation-demo.html` using a synthetic local fixture.
4. From web, run `node --experimental-strip-types --test tests/*.test.mjs`. See `docs/TR08_REGRESSION.md` for acceptance scenarios.

### Independent publishing
From repository root after dependencies are installed:
```powershell
.\\scripts\\Publish-TR08.ps1 -Target core
.\\scripts\\Publish-TR08.ps1 -Target PNG -Version 1.0.0
.\\scripts\\Publish-TR08.ps1 -Target Customer_B -Version 1.0.0
.\\scripts\\Verify-TR08Deployment.ps1
npx serve publish/core -l 5173
```
Stop the dev servers first. Run `database/Activate-TR08-PublishedProjects.sql` only after the versioned assets exist. Use the opt-in form URL with the API/Gateway running. To publish a new remote version, build/publish just that project with a new version, insert its ProjectMaster row and copy the corresponding extension rows, then activate it via a transaction. Compare the core file hashes before and after remote publication. A full page reload is required to switch versions. Restore the previous active row for rollback; do not delete old files. The static server is a local demonstration and does not protect tenant assets.

## Phase 18 — Business workspace (supersedes earlier opt-in instructions)
Use the normal core Webpack URL http://localhost:5173/ (or /?static=false).
Set VITE_TENANT_ID in web/.env.local before starting the core; tenant identity
is still a local simulation, not authentication. The old extensions and demoTenant
query parameters are no longer needed or used to select a tenant. Vite remains
core-only. Apply database/Update-TR08-BusinessUI.sql after the original TR-08
seed, including for an existing database. Restart the business API and rebuild
both host and remotes to consume the new metadata and exports. Only explicitly
placed components/pages render; hidden or unplaced exposures are not business UI.
If metadata loading fails, retry without discarding the form; saving is blocked
until project configuration resolves. Remote module failures log details in the
browser console. Retry reloads a section; a version or container initialization
conflict may require a full page reload. Use synthetic data only. Order estimates
and approval status remain non-persistent; this change does not extend the save
contract. The separate federation diagnostic page remains available.

## Phase 19 — Final extensibility refinement (supersedes earlier TR-08 setup)
Apply Seed-TR08-Projects.sql, Update-TR08-BusinessUI.sql, then Update-TR08-Extensibility.sql to the same verification database. The final script upgrades sample version 1.0.0 with draft field definitions and onLoad/onClick/afterSave bindings. Restart API and rebuild the core and remote. Draft fields and updates are metadata-defined and never included in the existing record save payload. Remote controls may subscribe to form events; subscriptions return cleanup callbacks. Recalculate invokes a configured onClick method. Order review status resets on edits and successful saves. If remote initialization is incompatible, the UI requires a page reload and warns about unsaved values.

For independent deployment, publish one remote with a new version, run Register-TR08-ProjectVersion.sql with the appropriate tenant/project/source/target version, then Activate-TR08-PublishedProjects.sql with the target tenant/project/version. Run activation separately for each project on initial setup. Roll back by selecting the previous published version; other tenants are unchanged. Verify-TR08Deployment.ps1 accepts independent PNGVersion and CustomerBVersion values. Do not activate a version before its assets and metadata are verified.

Generate genuine lockfiles with npm install --package-lock-only --ignore-scripts from web/webpack-tools, projects/PNG and projects/Customer_B, review and commit them to the feature branch. Then install with npm ci. Registry access is required. Existing Vite workflow and backend save contract are unchanged. Authentication, actual asset authorization and project-specific persistence remain out of the reduced prototype scope.

### Workspace initialization recovery
If navigation appears but initial project calculation fails, the project configuration has already been resolved. The business sections can render once draft fields are initialized; the save gate remains closed until required startup processing succeeds. Retry initialization uses existing draft values; incompatible containers require a confirmed page reload. Inspect the browser Console for [Project method] Invocation failed and [Project initialization] Failed (includes extension, module, export and remote path). Check remoteEntry.js and async chunk requests in Network. A missing/malformed metadata configuration is handled separately. No validation or existing persistence is bypassed.
