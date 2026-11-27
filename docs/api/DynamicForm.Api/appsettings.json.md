# appsettings.json

Source: [appsettings.json](../../../api/DynamicForm.Api/appsettings.json). Baseline: `9d608944c0a80536d33c3c444e1ca4f640e0e69b`.

## Overview
Base business API application settings loaded by the default ASP.NET Core configuration builder. Not the dynamic form metadata file.

## Existing settings
| Key | Meaning / existing value |
|---|---|
| ConnectionStrings:DefaultConnection | Windows LocalDB named MSSQLLocalDB; database DynamicFormPrototype; integrated/trusted authentication and TrustServerCertificate=True |
| Logging:LogLevel:Default | Information |
| Logging:LogLevel:Microsoft.AspNetCore | Warning |
| AllowedHosts | * |

Connection string uses JSON escaping for the backslash in SQL Server instance name. Program.cs retrieves DefaultConnection via GetConnectionString and passes it to UseSqlServer. MigrateAsync uses resolved connection at startup. No username/password is copied to this guide. Logging defaults affect logging categories; AllowedHosts wildcard is a host-filter setting, not a CORS origin rule.

## Configuration precedence
With default builder, environment-specific JSON and other higher priority providers (including environment variables and command line) can override values. Development user secrets can apply when configured. ConnectionStrings__DefaultConnection is an environment variable form for the hierarchical key. Actual running settings are not determined solely by this file. Development JSON currently overrides only logging values.

## Edge cases
LocalDB is a Windows development database; unavailable instance, permission or schema issues can block startup. TrustServerCertificate bypasses normal certificate validation when applicable; this prototype setting is preserved, not recommended as production hardening. Never point migration-enabled startup at shared data accidentally.

## Refactoring and verification
Byte-for-byte unchanged, including connection string, encoding and all keys. No database contacted. Production secrets management, host restrictions and TLS configuration are deferred.
