# Program.cs

Source: [Program.cs](../../../api/DynamicForm.Api/Program.cs). Baseline: `9d608944c0a80536d33c3c444e1ca4f640e0e69b`.

## Overview
Top-level business API composition root. Builds the ASP.NET Core host, registers MVC, Problem Details, EF Core SQL Server, API explorer, Swagger and CORS, configures middleware, applies pending migrations at startup and runs the host. Gateway startup is separate and not edited.

## Dependencies and consumers
DynamicForm.Api.Data.AppDbContext; DynamicForm.Api.Middleware.CorrelationIdMiddleware and TenantResolutionMiddleware; Microsoft.AspNetCore.Mvc; Microsoft.EntityFrameworkCore; implicit ASP.NET Core hosting/DI imports. Controllers are discovered by MVC. Configuration is loaded by WebApplication.CreateBuilder(args). See [database context](Data/AppDbContext.cs.md), [middleware](Middleware/README.md), [controllers](Controllers/README.md), [project](DynamicForm.Api.csproj.md).

## Source-order breakdown
### Host and services
- const string DevCorsPolicy = "ReactDevOrigin"; used in AddPolicy and UseCors.
- WebApplication.CreateBuilder(args) creates builder with normal host/config/logging defaults.
- AddControllers registers MVC controller services; AddProblemDetails registers problem-detail support.
- Configure<ApiBehaviorOptions> sets InvalidModelStateResponseFactory. The callback receives ActionContext, creates ValidationProblemDetails(context.ModelState), sets Type https://example.invalid/problems/validation, Title "Request validation failed", Status 400, Detail "One or more request values are invalid.", Instance request path and Extensions["code"]="REQUEST_VALIDATION_FAILED". Returns BadRequestObjectResult. Applies to automatic invalid-model-state handling for API controllers, distinct from 422 validation inside RecordController.
- AddDbContext<AppDbContext>(options => options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection"))) registers context using configured SQL Server provider and default scoped lifetime. The key resolves ConnectionStrings:DefaultConnection; no alternate provider or fallback is added.
- AddEndpointsApiExplorer and AddSwaggerGen register API description and Swagger services. Registration is unconditional; serving Swagger is conditional later.
- AddCors registers ReactDevOrigin: WithOrigins("http://localhost:5173"), AllowAnyHeader(), AllowAnyMethod(). No AllowCredentials or explicit exposed response headers configured here. This is business API CORS, not gateway CORS. Policy registration is not restricted to Development.

### Build, startup and middleware
- builder.Build() constructs WebApplication.
- UseExceptionHandler and UseStatusCodePages register global handling for unhandled exceptions and otherwise-unmapped error statuses; Problem Details service supports applicable responses. Existing bodies are not automatically replaced merely because status is non-success.
- UseMiddleware<CorrelationIdMiddleware>() registers diagnostic correlation handling.
- using (var scope = app.Services.CreateScope()) resolves required AppDbContext from scoped provider and awaits Database.MigrateAsync(). Scope is disposed before proceeding. This is startup work, not request middleware; it runs in every environment and before app.Run. Pending migration operations execute on configured database. There is no local try/catch or retry in this block.
- If app.Environment.IsDevelopment(), register UseSwagger and UseSwaggerUI. Outside Development neither is registered here.
- UseCors(DevCorsPolicy), UseMiddleware<TenantResolutionMiddleware>(), MapControllers(), app.Run() complete the app. Source registration order unchanged; endpoint routing/framework-added middleware may have implicit placement.

## Flow
```mermaid
flowchart TD
 A[CreateBuilder] --> B[Register services]
 B --> C[Build application]
 C --> D[Register error and correlation middleware]
 D --> E[Create scope and await migrations]
 E --> F[Development Swagger registration if enabled]
 F --> G[Register CORS and tenant middleware]
 G --> H[Map controllers and run host]
```
Per request, configured error handling/correlation precedes Swagger (when enabled), then CORS and tenant resolution, then controllers where applicable. CORS or Swagger may short circuit. Tenant middleware bypasses OPTIONS and Swagger segments as documented separately.

## Refactoring
Three whitespace-only improvements: blank line after ApiBehaviorOptions block, blank line after AddSwaggerGen, and wrap existing CORS fluent chain across three lines. All service calls, arguments, order, environment conditions and migration execution retained.

## Edge cases
Startup migration failures can prevent application startup; request error middleware is not a catch for startup migration exceptions. CORS origin is exact; localhost and 127.0.0.1 are not interchangeable origins. CORS is not authentication or tenant authorization. Swagger services are registered even outside Development, but UI and JSON middleware are development-only. Correlation header exposure differs from gateway; don't assume direct browser JavaScript can read it cross-origin.

## Deferred improvements (not implemented)
Externalizing CORS origins, deployment migration strategy, startup retry, exception policy and authentication require separate approval. No settings, dependencies or security policy changed.

## Verification
Exact source comparison; build, startup and HTTP tests not executed. See [phase checklist](README.md).
