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
Do not commit credentials. Business API startup applies migrations automatically; use an isolated database. Start it first, then inspect migration history and run needed fixture scripts in SSMS after reviewing their contents. Seed conditional visibility and cascading/mandatory sample data if required, then database/Seed-ApiMaster.sql. Run database/Verify-TR06.sql to confirm upload mappings. Seeds insert missing mappings rather than repairing existing rows. See [Database.md](Database.md).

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

## Build and tests
From root:
```powershell
dotnet build api/DynamicForm.Api
dotnet build api/DynamicForm.Gateway
dotnet build tests/StreamingProbe
dotnet test tests/DynamicForm.Api.Tests --filter "FullyQualifiedName~FileStreamServiceTests"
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
