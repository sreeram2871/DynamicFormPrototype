# AppDbContext.cs

Source: [AppDbContext.cs](../../../../api/DynamicForm.Api/Data/AppDbContext.cs). Baseline: `29a022c30a6acf462c8340b73226b89e0668149e`.

## 1. Overview
AppDbContext is the business API's EF Core unit of work and relational model configuration. It exposes seven entity sets and configures their constraints, relationships, indexes and defaults in OnModelCreating. It does not implement HTTP routing, tenant resolution, DTO binding or business validation. The gateway uses a separate GatewayDbContext, outside this phase.

## 2. Dependencies and consumers
- DynamicForm.Api.Models supplies the seven entity types; see [model documentation](../Models/README.md).
- Microsoft.EntityFrameworkCore supplies DbContext, DbContextOptions, DbSet, ModelBuilder, DeleteBehavior and fluent configuration extensions.
- [Program.cs](../../../../api/DynamicForm.Api/Program.cs) registers AddDbContext with UseSqlServer and the existing DefaultConnection key, and calls Database.MigrateAsync in a service scope during startup.
- [CategoriesController](../../../../api/DynamicForm.Api/Controllers/CategoriesController.cs) reads tenant categories and options; [ConfigController](../../../../api/DynamicForm.Api/Controllers/ConfigController.cs) reads definitions and rules; [RecordController](../../../../api/DynamicForm.Api/Controllers/RecordController.cs) loads tracked records for updates, validates and calls SaveChangesAsync.
- ComponentApiOptions, ComponentPersistence and GridPersistence in the Mapping directory query configured options and/or manipulate tracked component values.
- The [model snapshot](../../../../api/DynamicForm.Api/Data/Migrations/AppDbContextModelSnapshot.cs) records the migration model; reviewed for context only, not edited. The project targets net10.0 and references EF Core SQL Server and Design 10.*.

## 3. Detailed source breakdown
### Constructor and DbSets
The sealed class uses a primary constructor taking DbContextOptions<AppDbContext> and passes options to DbContext. Connection/provider configuration belongs to the host, not this class. AddDbContext uses the normal scoped lifetime; contexts should not be shared across parallel requests or threads.

Each expression-bodied property calls Set<T>(); EF supplies the entity set. These are query/tracking entry points, not eagerly materialized lists. In source order:

| Property | Entity | Use |
|---|---|---|
| FormRecords | FormRecord | Current tenant's static record and navigation collections |
| DynamicFieldDefinitions | DynamicFieldDefinition | Tenant-owned metadata |
| DynamicFieldValues | DynamicFieldValue | Raw dynamic values |
| DynamicFieldDependencies | DynamicFieldDependency | Conditional visibility and required overrides |
| Categories | Category | Tenant-owned parent choices |
| CategoryDependentOptions | CategoryDependentOption | Cascading child choices |
| FormComponentValues | FormComponentValue | Standalone component instances and grid rows |

### OnModelCreating(ModelBuilder modelBuilder)
Protected override; configures the EF model when built by EF (normally cached), not for every API request. No explicit return value, SQL execution, asynchronous operation, tenant query filter or seed data in this method. Entity<T>() returns the fluent builder for that entity. Calls and their original order are preserved.

#### Category
Name required, maximum 200; IsActive database default true. Unique index (TenantId, Name) prevents duplicate names within a tenant according to database collation. Alternate key (TenantId, Id) named AK_Categories_TenantId_Id allows tenant-aware foreign keys. Primary key Id is conventional.

#### CategoryDependentOption
OptionValue required/max 100; OptionLabel required/max 200; IsActive default true. Alternate key (TenantId, ParentCategoryId, Id) named AK_CategoryDependentOptions_Tenant_Parent_Id supports record selection membership. Unique index (TenantId, ParentCategoryId, OptionValue) constrains duplicate values; lookup index (TenantId, ParentCategoryId, IsActive, DisplayOrder) supports cascading selection. HasOne<Category>().WithMany(c => c.DependentOptions) configures child FK (TenantId, ParentCategoryId) to Category(TenantId, Id), Restrict. No child reference navigation is declared.

#### FormRecord
Id ValueGeneratedNever: application supplies the ID (RecordController currently allocates Max+1 for a new record). StudentStatus required/max 20/default "Yes"; the controller separately accepts only Yes or No. Unique index TenantId enforces at most one persisted record per tenant. Optional category FK (TenantId, CategoryId) references Category(TenantId, Id), Restrict. Optional child selection FK (TenantId, CategoryId, CategoryDependentOptionId) references CategoryDependentOption(TenantId, ParentCategoryId, Id), Restrict. Alternate key (TenantId, Id) named AK_FormRecords_TenantId_Id supports composite component ownership. Nullable selection IDs remain unchanged.

#### FormComponentValue
ComponentKey and InstanceKey required/max 100; GridKey optional/max 100; ValuesJson required. Nonunique index (TenantId, FormRecordId, GridKey, DisplayOrder) supports grouped ordered lookup. Unique index (TenantId, FormRecordId, InstanceKey) prevents duplicate instance IDs across standalone components and grids of the same record. HasOne<FormRecord>().WithMany(r => r.ComponentValues) configures composite FK (TenantId, FormRecordId) to FormRecord(TenantId, Id), Cascade. Explicit table FormComponentValues with check constraint CK_FormComponentValues_ValuesJson, expression ISJSON([ValuesJson]) = 1. This is SQL JSON validity, not a validation of dictionary value types. GridKey null identifies standalone instances by application convention.

#### DynamicFieldDefinition
Unique index (TenantId, Label) constrains logical field identity per tenant. Alternate key (TenantId, Id) named AK_DynamicFieldDefinitions_TenantId_Id supports tenant-aware conditional rule references. Other property mappings follow model metadata and provider conventions; no explicit OptionsJson check or max length declared here.

#### DynamicFieldValue
Unique index (FormRecordId, DynamicFieldDefinitionId) ensures at most one row per definition in a record. HasOne<FormRecord>().WithMany(r => r.DynamicFieldValues) uses FormRecordId alone, Cascade. HasOne<DynamicFieldDefinition>().WithMany() uses DynamicFieldDefinitionId alone, Restrict. Unlike component and dependency relationships, these FKs do not include the denormalized TenantId. Existing application tenant filtering and assignment remain important; no new enforcement is added in this phase.

#### DynamicFieldDependency
ParentFieldKey required/max 100; TriggerValue required/max 200; DisplayOrder default 1; IsActive default true. Unique index (TenantId, ParentFieldKey, TriggerValue, DynamicFieldDefinitionId) constrains identical rule mappings. Lookup index (TenantId, ParentFieldKey, TriggerValue, IsActive) supports active conditional rule queries. Composite FK (TenantId, DynamicFieldDefinitionId) references definition(TenantId, Id), Restrict. RequiredOverride remains nullable on the entity; it is interpreted in the mapping/controller, not here.

### Relationship summary
| Dependent | Foreign key | Principal key | Delete |
|---|---|---|---|
| CategoryDependentOption | TenantId, ParentCategoryId | Category: TenantId, Id | Restrict |
| FormRecord | TenantId, CategoryId | Category: TenantId, Id | Restrict |
| FormRecord | TenantId, CategoryId, CategoryDependentOptionId | CategoryDependentOption: TenantId, ParentCategoryId, Id | Restrict |
| FormComponentValue | TenantId, FormRecordId | FormRecord: TenantId, Id | Cascade |
| DynamicFieldValue | FormRecordId | FormRecord: Id | Cascade |
| DynamicFieldValue | DynamicFieldDefinitionId | DynamicFieldDefinition: Id | Restrict |
| DynamicFieldDependency | TenantId, DynamicFieldDefinitionId | DynamicFieldDefinition: TenantId, Id | Restrict |

The snapshot also records convention-created FK indexes, SQL types and identity configuration; these are not all explicitly declared in this source. For example DynamicFieldDefinition.Label maps to nvarchar(450) in the snapshot, while FormRecord.Id has no identity generation. No snapshot or migration edits are made.

### Execution flow
```mermaid
flowchart TD
 A[Program registers SQL Server context] --> B[Scoped AppDbContext]
 B --> C[EF builds or reuses relational model]
 C --> D[Controller queries tenant data]
 D --> E[Tracked changes and validation]
 E --> F[SaveChangesAsync]
 F --> G[SQL Server constraints]
```
Startup migration execution is a separate host operation; GET paths may use AsNoTracking; save paths load tracked entities. The context does not automatically enforce tenant ownership on all queries.

## 4. Refactoring changes
Three whitespace-only edits: remove the initial blank line, remove the extra blank line before FormComponentValues, and split the existing StudentStatus fluent chain across lines. The identical method calls and order remain, including HasMaxLength(20), HasDefaultValue("Yes") and IsRequired(). No API signature, mapping, configuration, migration, schema, behavior or dependency changes. No methods extracted; no IEntityTypeConfiguration classes added.

## 5. Edge cases and gotchas
- CLR property initializers and SQL defaults are distinct. Do not change EF default/sentinel behavior casually.
- IsRequired/HasMaxLength do not replace request validation. SQL collation affects uniqueness and text equality.
- Restrict and Cascade describe configured deletion behavior; actual database constraints depend on applied migrations. Optional composite foreign keys containing null do not enforce a complete relationship in the same manner as nonnull keys; controller checks selection compatibility.
- No global query filter exists here; tenant IDs are explicitly filtered by callers. Single-column DynamicFieldValue relationships do not enforce tenant consistency by themselves.
- An index is not an ORDER BY. Consumers must specify sorting; a lookup index does not guarantee result order.
- Existing Max+1 allocation can race under concurrent creation; this is outside scope.
- A static source comparison does not establish actual live database schema or migration health.

## 6. Deferred improvements (not implemented)
Extracting configuration classes could be considered in a separately approved structural phase; changing configuration order or registration may affect conventions and should be model-diff tested. Composite tenant FKs for DynamicFieldValue, generated record IDs, global tenant filters, concurrency tokens or stronger JSON checks would change behavior/schema. No such changes are included.

## 7. Verification
Compare baseline and branch AppDbContext source ignoring only the intentional whitespace edits; confirm migration/snapshot, entities, controllers and config are unchanged. Runtime build and EF pending-model-change check not executed here. See [review checklist](README.md).
