# GatewayDbContext.cs — API Master persistence

## 1. Overview
Defines the routing entity and EF Core context used by the gateway. The context reads the routing store, not business form records.

## 2. Dependencies
Imports Microsoft.EntityFrameworkCore. [Program.cs](../Program.cs.md) registers this context and [ApiRoutingService.cs](../Services/ApiRoutingService.cs.md) queries it. [Seed-ApiMaster.sql](../../../../../database/Seed-ApiMaster.sql) creates/seeds the existing table independently of the gateway.

## 3. Detailed breakdown (source order)
The file-scoped namespace is DynamicForm.Gateway.Data. Both classes are sealed.
### ApiMaster
| Property | Type/default | Purpose |
|---|---|---|
| Id | int / 0 before persistence | EF convention key; seed DDL uses identity primary key. |
| TenantId | int / 0 | Separates route mappings by tenant. |
| ApiCode | string / empty | Logical operation code used by the frontend and route. |
| HttpMethod | string / empty | Distinguishes operations using different HTTP methods. |
| TargetUrl | string / empty | Configured destination, potentially containing a supported path placeholder. |
| IsActive | bool / true | Enables or disables eligibility for lookup. |

Auto-properties allow EF to materialize rows. Initializers define CLR defaults, not a validation policy; database constraints are separate.
### GatewayDbContext
- Primary constructor accepts DbContextOptions<GatewayDbContext> and passes them to DbContext, allowing the registered SQL provider and connection settings to be applied.
- Read-only expression-bodied property ApiMaster calls Set<ApiMaster>(); it exposes the queryable entity set.
- OnModelCreating(ModelBuilder b) obtains Entity<ApiMaster>() in local e, then maps to table ApiMaster.
- HasMaxLength defines ApiCode=100, HttpMethod=10, TargetUrl=1000 in model metadata.
- HasIndex(x => new { x.TenantId, x.ApiCode, x.HttpMethod }).IsUnique() declares a unique composite index. The seed creates a corresponding unique constraint; active status is not part of the key.
- No explicit save operation, migration invocation, tenant filter or relationship is declared in this file.

## 4. Refactoring notes
Only blank lines separate imports, namespace, classes and the context property/configuration. No model token changed; no migration or DDL was created.

## 5. Edge cases and gotchas
Schema must already exist. EF model configuration alone does not create the table at gateway startup. Empty CLR string defaults do not imply valid destinations. The context does not automatically enforce tenant filters: routing service adds its predicate. Duplicate matching records, if constraints are absent, can cause SingleOrDefaultAsync to throw. SQL collation influences string matching. Do not change entity names, property types, defaults, lengths or index order during cleanup.

## 6. Future improvement suggestions (not implemented)
Explicit schema management, database-level tenant policies, route auditing and stronger configuration validation require separate approval.

## 7. Verification
Static whitespace comparison passed. Actual database schema and runtime queries were not tested.
