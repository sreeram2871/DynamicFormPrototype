# appsettings.json — Gateway configuration

## 1. Overview
Default runtime configuration for the gateway. Values feed SQL Server connectivity, destination policy, frontend CORS and log filtering.

## 2. Dependencies
ASP.NET Core configuration loads JSON and other default providers. [Program.cs](Program.cs.md) reads DefaultConnection and FrontendOrigin. [ApiRoutingService](Services/ApiRoutingService.cs.md) reads AllowedOrigins. Logging providers consume LogLevel. The database seed and business API must agree with the configured origin.

## 3. Detailed breakdown
| Key | Existing value or purpose | How used |
|---|---|---|
| ConnectionStrings:DefaultConnection | Existing SQL Server connection string (not reproduced) | GetConnectionString("DefaultConnection") configures GatewayDbContext. |
| Gateway:AllowedOrigins:0 | http://localhost:5196 | Allowed destination authority, compared case-insensitively. |
| Gateway:FrontendOrigin | http://localhost:5173 | Browser origin permitted by CORS. |
| Logging:LogLevel:Default | Information | Default minimum log level. |
| Logging:LogLevel:Microsoft.AspNetCore | Warning | Framework category override. |
| Logging:LogLevel:System.Net.Http.HttpClient | Warning | HTTP client category override. |

The nested objects group settings; AllowedOrigins is an array. No new key or value is introduced. Standard environment variable overrides include ConnectionStrings__DefaultConnection, Gateway__AllowedOrigins__0 and Gateway__FrontendOrigin. These are examples of existing provider conventions, not new required settings.

## 4. Refactoring notes
No change; source configuration is retained byte-for-byte. Connection details intentionally omitted here.

## 5. Edge cases and gotchas
Origin includes scheme and port, not a path. Business API address must match the allowed authority and seed targets. Frontend CORS origin is different from upstream destination origin. A missing allowed-origin array can fail during routing. Localhost refers to the machine/network namespace running the gateway. Changing logging can affect observed logs. CORS is not authentication.

## 6. Future improvement suggestions (not implemented)
External secret management, strongly typed options/startup validation and environment-specific policy files require separate approval.

## 7. Verification
Original blob retained; no connection attempt or configuration override applied.
