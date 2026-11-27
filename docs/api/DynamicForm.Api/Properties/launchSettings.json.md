# launchSettings.json

Source: [launchSettings.json](../../../../api/DynamicForm.Api/Properties/launchSettings.json). Baseline: `9d608944c0a80536d33c3c444e1ca4f640e0e69b`.

## Overview
Local launch profiles used by Visual Studio and dotnet run, not the deployed runtime configuration contract. $schema is https://json.schemastore.org/launchsettings.json for editor assistance.

## Profiles
| Setting | http | https |
|---|---|---|
| commandName | Project | Project |
| dotnetRunMessages | true | true |
| launchBrowser | false | false |
| applicationUrl | http://localhost:5196 | https://localhost:7223;http://localhost:5196 |
| environmentVariables:ASPNETCORE_ENVIRONMENT | Development | Development |

Both profiles run the project, emit run messages and do not automatically launch browser. HTTPS profile binds both URLs subject to local configuration and certificate availability. Development enables Swagger in Program.cs. No launchUrl is specified.

## Consumers and execution
From repository root, dotnet run --project api/DynamicForm.Api/DynamicForm.Api.csproj --launch-profile http uses the local HTTP profile. Gateway target configuration uses the business API's HTTP address in the existing local setup. The React dev origin 5173 and gateway port are separate. Launch profiles do not alter database settings directly; startup uses resolved DefaultConnection and runs migrations.

## Edge cases
Port conflicts, certificate problems and overrides can change actual binding or prevent startup. A published service or --no-launch-profile does not necessarily use these URLs or environment. No HTTPS redirection middleware is configured in Program.cs. Verify actual host messages rather than assuming launch configuration is active.

## Refactoring and verification
Source unchanged, including profiles, URLs, schema and encoding. No port, environment, certificate or browser behavior changed; no host started here.
