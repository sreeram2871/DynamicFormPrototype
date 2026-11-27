# DynamicForm.Gateway.csproj — Build and dependencies

## 1. Overview
MSBuild project definition for the gateway ASP.NET Core application.

## 2. Dependencies
Microsoft.NET.Sdk.Web and .NET 10 SDK; NuGet restores the declared EF Core packages. All C# files in the project are included through SDK defaults. [Program.cs](Program.cs.md) uses hosting and EF registration; [GatewayDbContext.cs](Data/GatewayDbContext.cs.md) uses EF Core; routing service uses async EF queries.

## 3. Detailed breakdown
| XML element/attribute | Existing value | Purpose |
|---|---|---|
| Project Sdk | Microsoft.NET.Sdk.Web | Web SDK build defaults and ASP.NET Core framework reference. |
| PropertyGroup / TargetFramework | net10.0 | Targets .NET 10. |
| Nullable | enable | Enables nullable reference type analysis. |
| ImplicitUsings | enable | SDK supplies common namespace imports. |
| ItemGroup / PackageReference | Microsoft.EntityFrameworkCore.SqlServer, 10.* | SQL Server EF provider and transitive runtime dependencies. |
| PackageReference | Microsoft.EntityFrameworkCore.Design, 10.* | Design-time EF tooling support. |
| PrivateAssets | all (Design package) | Prevents that dependency's assets from flowing transitively to consumers. |

Build from root: `dotnet build api/DynamicForm.Gateway/DynamicForm.Gateway.csproj`. Restore is normally implicit. No project reference to the business API: communication is HTTP, not an in-process dependency.

## 4. Refactoring notes
No source changes, package upgrades, new dependencies or project settings. Compact XML was left untouched to avoid even unnecessary project-file changes.

## 5. Edge cases and gotchas
10.* is a floating package version, not an exact patch pin; separate restores may resolve different versions. Existing declarations are preserved. A .NET 10 SDK and accessible NuGet sources are prerequisites. There is no gateway-specific test project in the scanned baseline.

## 6. Future improvement suggestions (not implemented)
Pin dependencies or introduce lock files, CI builds or a test project only as separately approved work; these change build policy or repository structure.

## 7. Verification
Original blob retained. SDK not available in the execution environment; build not run.
