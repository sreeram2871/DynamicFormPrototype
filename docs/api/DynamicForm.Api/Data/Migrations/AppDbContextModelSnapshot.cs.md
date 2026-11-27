# AppDbContextModelSnapshot.cs

Source: [AppDbContextModelSnapshot.cs](../../../../../api/DynamicForm.Api/Data/Migrations/AppDbContextModelSnapshot.cs). Baseline: `bc33f987af166bd63c5d664f3d4eadcbf5669fd6`.

## Overview and dependencies
Generated-marked ModelSnapshot subclass associated with AppDbContext via DbContext attribute. BuildModel(ModelBuilder) represents the latest migration model used by EF tooling to compare against the current model. It does not apply migrations, query SQL Server, describe current row contents or replace __EFMigrationsHistory. ProductVersion 10.0.15, identifier length 128 and SQL Server identity conventions are recorded.

## Detailed model blocks (source order)
Seven entities, with FormRecord.Id application assigned and other entity Ids SQL identity. The actual snapshot metadata follows. See [current context](../AppDbContext.cs.md) for source configuration.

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

## Latest target comparison
The model body between warning directives is identical to the latest designer after whitespace normalization in this source comparison. This is not an executed EF model-diff test. No persistent DisplayOrder default is declared in this snapshot; the historical grid migration adds the column with default 0. The snapshot contains no ApiMaster table because that belongs to the separate gateway context.

## Edge cases
Do not hand-edit the snapshot to suppress pending-model warnings. Source equality does not establish actual SQL Server schema or applied migration state. Historical SQL defaults/data conversions are not necessarily part of snapshot metadata.

## Refactoring and verification
Source retained byte-for-byte; no migration ID, namespace, schema operation, SQL literal, target model or historical metadata modified. Static comparison is the scope of verification. No database upgrade, rollback or runtime EF check executed. Any future schema correction must be separately approved, normally via a new migration rather than editing deployed history.
