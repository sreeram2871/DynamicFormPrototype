# 20261124180000_AddGridOwnership.Designer.cs

Source: [20261124180000_AddGridOwnership.Designer.cs](../../../../../api/DynamicForm.Api/Data/Migrations/20261124180000_AddGridOwnership.Designer.cs). Baseline: `bc33f987af166bd63c5d664f3d4eadcbf5669fd6`.

## Overview and dependencies
Generated-marked partial migration metadata for [20261124180000_AddGridOwnership](20261124180000_AddGridOwnership.cs.md). The DbContext attribute binds it to AppDbContext; Migration attribute preserves the exact ID 20261124180000_AddGridOwnership. BuildTargetModel(ModelBuilder) describes the historical target model, not live database contents or data backfill SQL. Uses EF Core model-building and provider extensions. ProductVersion 10.0.15, Relational:MaxIdentifierLength 128 and SQL Server identity convention are recorded. Nullable and obsolete-warning directives are retained.

## Historical change
Seven tables. Component gains nullable bounded GridKey, int DisplayOrder and ordered lookup index. Target model does not declare a permanent DisplayOrder default even though migration adds column with default 0. Existing JSON check, unique identity index and all relationships remain.

## Detailed model blocks (source order)
The following tables and fluent metadata summarize the actual recorded target model; missing explicit settings are not inferred as new constraints. Nonnullable value types and conventions can imply settings not explicitly chained.

### Category — properties and keys
| Property | CLR type | SQL type | Additional metadata |
|---|---|---|---|
| Id | int | int | generated on add; SQL identity |
| Id | int | not explicit | SQL identity |
| IsActive | bool | bit | generated on add; default true |
| Name | string | nvarchar(200) | required; max length 200 |
| TenantId | int | int | No additional explicit setting |

- `HasKey("Id")`
- `HasAlternateKey("TenantId", "Id") .HasName("AK_Categories_TenantId_Id")`
- `HasIndex("TenantId", "Name") .IsUnique()`
- `ToTable("Categories")`

### CategoryDependentOption — properties and keys
| Property | CLR type | SQL type | Additional metadata |
|---|---|---|---|
| Id | int | int | generated on add; SQL identity |
| Id | int | not explicit | SQL identity |
| DisplayOrder | int | int | No additional explicit setting |
| IsActive | bool | bit | generated on add; default true |
| OptionLabel | string | nvarchar(200) | required; max length 200 |
| OptionValue | string | nvarchar(100) | required; max length 100 |
| ParentCategoryId | int | int | No additional explicit setting |
| TenantId | int | int | No additional explicit setting |

- `HasKey("Id")`
- `HasAlternateKey("TenantId", "ParentCategoryId", "Id") .HasName("AK_CategoryDependentOptions_Tenant_Parent_Id")`
- `HasIndex("TenantId", "ParentCategoryId", "OptionValue") .IsUnique()`
- `HasIndex("TenantId", "ParentCategoryId", "IsActive", "DisplayOrder")`
- `ToTable("CategoryDependentOptions")`

### DynamicFieldDefinition — properties and keys
| Property | CLR type | SQL type | Additional metadata |
|---|---|---|---|
| Id | int | int | generated on add; SQL identity |
| Id | int | not explicit | SQL identity |
| DefaultValue | string | nvarchar(max) | No additional explicit setting |
| DisplayOrder | int | int | No additional explicit setting |
| Format | string | nvarchar(max) | required |
| Label | string | nvarchar(450) | required |
| OptionsJson | string | nvarchar(max) | No additional explicit setting |
| Required | bool | bit | No additional explicit setting |
| TenantId | int | int | No additional explicit setting |
| Title | string | nvarchar(max) | required |
| Type | string | nvarchar(max) | required |

- `HasKey("Id")`
- `HasAlternateKey("TenantId", "Id") .HasName("AK_DynamicFieldDefinitions_TenantId_Id")`
- `HasIndex("TenantId", "Label") .IsUnique()`
- `ToTable("DynamicFieldDefinitions")`

### DynamicFieldDependency — properties and keys
| Property | CLR type | SQL type | Additional metadata |
|---|---|---|---|
| Id | int | int | generated on add; SQL identity |
| Id | int | not explicit | SQL identity |
| DisplayOrder | int | int | generated on add; default 1 |
| DynamicFieldDefinitionId | int | int | No additional explicit setting |
| IsActive | bool | bit | generated on add; default true |
| ParentFieldKey | string | nvarchar(100) | required; max length 100 |
| RequiredOverride | bool? | bit | No additional explicit setting |
| TenantId | int | int | No additional explicit setting |
| TriggerValue | string | nvarchar(200) | required; max length 200 |

- `HasKey("Id")`
- `HasIndex("TenantId", "DynamicFieldDefinitionId")`
- `HasIndex("TenantId", "ParentFieldKey", "TriggerValue", "DynamicFieldDefinitionId") .IsUnique()`
- `HasIndex("TenantId", "ParentFieldKey", "TriggerValue", "IsActive")`
- `ToTable("DynamicFieldDependencies")`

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

### FormComponentValue — properties and keys
| Property | CLR type | SQL type | Additional metadata |
|---|---|---|---|
| Id | int | int | generated on add; SQL identity |
| Id | int | not explicit | SQL identity |
| ComponentKey | string | nvarchar(100) | required; max length 100 |
| DisplayOrder | int | int | No additional explicit setting |
| GridKey | string | nvarchar(100) | max length 100 |
| FormRecordId | int | int | No additional explicit setting |
| InstanceKey | string | nvarchar(100) | required; max length 100 |
| TenantId | int | int | No additional explicit setting |
| ValuesJson | string | nvarchar(max) | required |

- `HasKey("Id")`
- `HasIndex("TenantId", "FormRecordId", "InstanceKey").IsUnique()`
- `HasIndex("TenantId", "FormRecordId", "GridKey", "DisplayOrder")`
- `ToTable("FormComponentValues", t => t.HasCheckConstraint("CK_FormComponentValues_ValuesJson", "ISJSON([ValuesJson]) = 1"))`

### FormRecord — properties and keys
| Property | CLR type | SQL type | Additional metadata |
|---|---|---|---|
| Id | int | int | No additional explicit setting |
| Category | string | nvarchar(max) | required |
| CategoryDependentOptionId | int? | int | No additional explicit setting |
| CategoryId | int? | int | No additional explicit setting |
| Name | string | nvarchar(max) | required |
| Priority | string | nvarchar(max) | required |
| StudentStatus | string | nvarchar(20) | required; generated on add; max length 20; default "Yes" |
| TenantId | int | int | No additional explicit setting |

- `HasKey("Id")`
- `HasAlternateKey("TenantId", "Id").HasName("AK_FormRecords_TenantId_Id")`
- `HasIndex("TenantId") .IsUnique()`
- `HasIndex("TenantId", "CategoryId", "CategoryDependentOptionId")`
- `ToTable("FormRecords")`

### CategoryDependentOption — relationships/navigation
- `b.HasOne("DynamicForm.Api.Models.Category", null) .WithMany("DependentOptions") .HasForeignKey("TenantId", "ParentCategoryId") .HasPrincipalKey("TenantId", "Id") .OnDelete(DeleteBehavior.Restrict) .IsRequired()`

### DynamicFieldDependency — relationships/navigation
- `b.HasOne("DynamicForm.Api.Models.DynamicFieldDefinition", null) .WithMany() .HasForeignKey("TenantId", "DynamicFieldDefinitionId") .HasPrincipalKey("TenantId", "Id") .OnDelete(DeleteBehavior.Restrict) .IsRequired()`

### DynamicFieldValue — relationships/navigation
- `b.HasOne("DynamicForm.Api.Models.DynamicFieldDefinition", null) .WithMany() .HasForeignKey("DynamicFieldDefinitionId") .OnDelete(DeleteBehavior.Restrict) .IsRequired()`
- `b.HasOne("DynamicForm.Api.Models.FormRecord", null) .WithMany("DynamicFieldValues") .HasForeignKey("FormRecordId") .OnDelete(DeleteBehavior.Cascade) .IsRequired()`

### FormComponentValue — relationships/navigation
- `b.HasOne("DynamicForm.Api.Models.FormRecord", null) .WithMany("ComponentValues") .HasForeignKey("TenantId", "FormRecordId") .HasPrincipalKey("TenantId", "Id") .OnDelete(DeleteBehavior.Cascade) .IsRequired()`

### FormRecord — relationships/navigation
- `b.HasOne("DynamicForm.Api.Models.Category", null) .WithMany() .HasForeignKey("TenantId", "CategoryId") .HasPrincipalKey("TenantId", "Id") .OnDelete(DeleteBehavior.Restrict)`
- `b.HasOne("DynamicForm.Api.Models.CategoryDependentOption", null) .WithMany() .HasForeignKey("TenantId", "CategoryId", "CategoryDependentOptionId") .HasPrincipalKey("TenantId", "ParentCategoryId", "Id") .OnDelete(DeleteBehavior.Restrict)`

### Category — relationships/navigation
- `b.Navigation("DependentOptions")`

### FormRecord — relationships/navigation
- `b.Navigation("ComponentValues")`
- `b.Navigation("DynamicFieldValues")`

## Edge cases
A designer is cumulative model metadata, not an independent migration or a live schema snapshot. Up/Down and raw SQL may include transient backfill defaults or data changes not expressed here. Do not regenerate old designers from today's model.

## Refactoring and verification
Source retained byte-for-byte; no migration ID, namespace, schema operation, SQL literal, target model or historical metadata modified. Static comparison is the scope of verification. No database upgrade, rollback or runtime EF check executed. Any future schema correction must be separately approved, normally via a new migration rather than editing deployed history.
