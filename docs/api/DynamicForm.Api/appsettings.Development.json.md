# appsettings.Development.json

Source: [appsettings.Development.json](../../../api/DynamicForm.Api/appsettings.Development.json). Baseline: `9d608944c0a80536d33c3c444e1ca4f640e0e69b`.

## Overview
Environment-specific override loaded by default configuration builder when environment is Development.

## Existing keys
| Key | Value |
|---|---|
| Logging:LogLevel:Default | Information |
| Logging:LogLevel:Microsoft.AspNetCore | Warning |

Both values currently match base appsettings.json. There are no connection string, AllowedHosts, CORS or Swagger settings in this file. Base values remain unless other providers override them. Launch profiles set ASPNETCORE_ENVIRONMENT=Development; the environment controls Swagger middleware in Program.cs. This JSON does not itself enable Swagger.

## Edge cases
Environment variables, command line and configured development secrets may override resolved settings. File absence or environment selection affects loading according to default builder conventions. No change to logging level or environment naming.

## Refactoring and verification
Source blob unchanged. No runtime configuration resolution test executed. Removing apparently redundant overrides would alter future precedence behavior and was deliberately avoided.
