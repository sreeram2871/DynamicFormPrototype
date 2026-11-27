# 20261112091126_AddTenantAndDynamicFieldTables.Designer.cs

Source: [20261112091126_AddTenantAndDynamicFieldTables.Designer.cs](../../../../../api/DynamicForm.Api/Data/Migrations/20261112091126_AddTenantAndDynamicFieldTables.Designer.cs). Baseline: `bc33f987af166bd63c5d664f3d4eadcbf5669fd6`.

## Overview and dependencies
Generated-marked partial migration metadata for [20261112091126_AddTenantAndDynamicFieldTables](20261112091126_AddTenantAndDynamicFieldTables.cs.md). The DbContext attribute binds it to AppDbContext; Migration attribute preserves the exact ID 20261112091126_AddTenantAndDynamicFieldTables. BuildTargetModel(ModelBuilder) describes the historical target model, not live database contents or data backfill SQL. Uses EF Core model-building and provider extensions. ProductVersion 10.0.15, Relational:MaxIdentifierLength 128 and SQL Server identity convention are recorded. Nullable and obsolete-warning directives are retained.

## Historical change
Three tables; FormRecord no longer has expiry columns, and has unique TenantId. Dynamic values use single-column FKs: definition Restrict, record Cascade; navigation DynamicFieldValues. The migration's TenantId backfill default is not represented as a default in target metadata.

## Detailed model blocks (source order)
The following tables and fluent metadata summarize the actual recorded target model; missing explicit settings are not inferred as new constraints. Nonnullable value types and conventions can imply settings not explicitly chained.

### DynamicFieldDefinition — properties and keys
| Property | CLR type | SQL type | Additional metadata |
|---|---|---|---|
| Id | int | int | generated on add; SQL identity |
| Id | int | not explicit | SQL identity |
| DefaultValue | string | nvarchar(max) | No additional explicit setting |
| DisplayOrder | int | int | No additional explicit setting |
| Format | string | nvarchar(max) | required |
| Label | string | nvarchar(450) | required |
| Required | bool | bit | No additional explicit setting |
| TenantId | int | int | No additional explicit setting |
| Title | string | nvarchar(max) | required |
| Type | string | nvarchar(max) | required |

- `HasKey("Id")`
- `HasIndex("TenantId", "Label") .IsUnique()`
- `ToTable("DynamicFieldDefinitions")`

### DynamicFieldValue — properties and keys
| Property | CLR type | SQL type | Additional metadata |
|---|---|---|---|
| Id | int | int | generated on add; SQL identity |
| Id | int | not explicit | SQL identity |
| DynamicFieldDefinitionId | int | int | No additional explicit setting |
| FormRecordId | int | int | No additional explicit setting |
| TenantId | int | int | No additional explicit setting |
| Value | string | nvarchar(max) | No additional explicit setting |

- `HasKey("Id")`
- `HasIndex("DynamicFieldDefinitionId")`
- `HasIndex("FormRecordId", "DynamicFieldDefinitionId") .IsUnique()`
- `ToTable("DynamicFieldValues")`

### FormRecord — properties and keys
| Property | CLR type | SQL type | Additional metadata |
|---|---|---|---|
| Id | int | int | No additional explicit setting |
| Category | string | nvarchar(max) | required |
| Name | string | nvarchar(max) | required |
| Priority | string | nvarchar(max) | required |
| TenantId | int | int | No additional explicit setting |

- `HasKey("Id")`
- `HasIndex("TenantId") .IsUnique()`
- `ToTable("FormRecords")`

### DynamicFieldValue — relationships/navigation
- `b.HasOne("DynamicForm.Api.Models.DynamicFieldDefinition", null) .WithMany() .HasForeignKey("DynamicFieldDefinitionId") .OnDelete(DeleteBehavior.Restrict) .IsRequired()`
- `b.HasOne("DynamicForm.Api.Models.FormRecord", null) .WithMany("DynamicFieldValues") .HasForeignKey("FormRecordId") .OnDelete(DeleteBehavior.Cascade) .IsRequired()`

### FormRecord — relationships/navigation
- `b.Navigation("DynamicFieldValues")`

## Edge cases
A designer is cumulative model metadata, not an independent migration or a live schema snapshot. Up/Down and raw SQL may include transient backfill defaults or data changes not expressed here. Do not regenerate old designers from today's model.

## Refactoring and verification
Source retained byte-for-byte; no migration ID, namespace, schema operation, SQL literal, target model or historical metadata modified. Static comparison is the scope of verification. No database upgrade, rollback or runtime EF check executed. Any future schema correction must be separately approved, normally via a new migration rather than editing deployed history.
