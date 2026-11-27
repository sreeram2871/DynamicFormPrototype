# DynamicForm.Api.csproj

Source: [DynamicForm.Api.csproj](../../../api/DynamicForm.Api/DynamicForm.Api.csproj). Baseline: `9d608944c0a80536d33c3c444e1ca4f640e0e69b`.

## Overview
SDK-style MSBuild project for business API. Microsoft.NET.Sdk.Web supplies web hosting/build defaults.

## Properties
| Property | Existing value | Meaning |
|---|---|---|
| TargetFramework | net10.0 | Targets .NET 10 |
| Nullable | enable | Enables nullable reference annotations and analysis |
| ImplicitUsings | enable | Enables SDK implicit imports |

## Package references
| Package | Version declaration | Role |
|---|---|---|
| Microsoft.EntityFrameworkCore.Design | 10.* | EF design-time services for tooling |
| Microsoft.EntityFrameworkCore.SqlServer | 10.* | SQL Server provider used by Program.cs and migrations |
| Swashbuckle.AspNetCore | 11.0.0 | Swagger generation and middleware |

Design package metadata: IncludeAssets = runtime; build; native; contentfiles; analyzers; buildtransitive. PrivateAssets=all prevents dependency assets flowing transitively to consuming projects. Floating 10.* does not pin exact patch versions; historical designer ProductVersion 10.0.15 is not evidence of today's restored package version. No explicit custom content or build target entries in this file; SDK conventions apply.

## Consumers and behavior
dotnet restore/build/run and Visual Studio use this project. Program.cs uses provider and Swagger extensions; AppDbContext and migration tooling use EF Core. No change to SDK, framework, compile settings, package versions, asset lists or dependencies.

## Edge cases and deferred improvements
Restored patch versions can change between environments; compare with identical restored versions during regression. Pinning versions or changing asset metadata would alter dependency policy and is outside scope. No restore/build executed in this phase.

## Verification
Source blob unchanged; see [checklist](README.md).
