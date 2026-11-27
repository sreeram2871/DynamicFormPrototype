# launchSettings.json — Local gateway launch profile

## 1. Overview
Defines the local development launch profile consumed by .NET tooling, not the public routing configuration.

## 2. Dependencies
Used by dotnet run and IDE tooling. [Program.cs](../Program.cs.md) starts the web host. Frontend [formApi.ts](../../../../../web/src/api/formApi.ts) defaults to the same gateway port.

## 3. Detailed breakdown
- profiles: contains named launch profiles.
- http: existing profile name.
- commandName: Project — run the gateway project.
- applicationUrl: http://localhost:5296 — local HTTP binding when the profile is used.
- environmentVariables: sets ASPNETCORE_ENVIRONMENT to Development for this launch.
- No HTTPS profile, additional ports or launch browser setting are declared.

From repository root: `dotnet run --project api/DynamicForm.Gateway/DynamicForm.Gateway.csproj --launch-profile http`. Requires .NET 10 and valid existing configuration; route lookup also requires ApiMaster to be prepared.

## 4. Refactoring notes
No changes; file kept byte-for-byte.

## 5. Edge cases and gotchas
Launch settings are tooling-specific and are not normally deployed as production binding configuration. --no-launch-profile bypasses this profile; other hosting settings can control binding. Port collisions prevent startup. Frontend VITE_GATEWAY_URL must match the running gateway. Development environment does not authenticate users.

## 6. Future improvement suggestions (not implemented)
HTTPS or additional environment profiles would change launch behavior and are intentionally deferred.

## 7. Verification
Original blob retained; host startup not executed.
