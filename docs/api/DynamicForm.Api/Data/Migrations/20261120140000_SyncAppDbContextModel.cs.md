# 20261120140000_SyncAppDbContextModel.cs

Source: [20261120140000_SyncAppDbContextModel.cs](../../../../../api/DynamicForm.Api/Data/Migrations/20261120140000_SyncAppDbContextModel.cs). Baseline: `bc33f987af166bd63c5d664f3d4eadcbf5669fd6`.

## Overview
Synchronize model indexes. Migration 5 of 7 in the current business API repository.

## Dependencies and structure
Uses Microsoft.EntityFrameworkCore.Migrations (and System where historical date/time types are used), namespace DynamicForm.Api.Data.Migrations, partial Migration class SyncAppDbContextModel. The matching [designer](20261120140000_SyncAppDbContextModel.Designer.cs.md) supplies migration identity and target model. Up(MigrationBuilder) and Down(MigrationBuilder) register operations; EF generates and executes provider-specific SQL when migrating. The source is not a standalone script to run against an arbitrary database.

## Up — operations in source order
Drops IX_FormRecords_TenantId_CategoryId. Raw SQL checks sys.indexes for IX_DynamicFieldDependencies_TenantId_DynamicFieldDefinitionId on dbo.DynamicFieldDependencies, then creates the nonclustered index on TenantId, DynamicFieldDefinitionId if absent.

## Down — rollback operations
Conditionally drops dependency FK lookup index, then recreates record tenant/category index.

## Data and schema considerations
Only dependency index creation/removal is guarded; dropping the record index in Up and recreating it in Down assumes the expected historical schema. No data backfill. Do not replay this file on a database independently of migration history.

## Existing consumers and sequence
[Program.cs](../../../../../api/DynamicForm.Api/Program.cs) calls Database.MigrateAsync at startup. [AppDbContext](../AppDbContext.cs.md) documents current mappings rather than historical state. Predecessor: [20261120130000_AddCascadingDropdownsAndRequiredOverrides](20261120130000_AddCascadingDropdownsAndRequiredOverrides.cs.md). Successor: [20261124120000_AddFormComponentValues](20261124120000_AddFormComponentValues.cs.md). Applied state must be checked in the actual database's __EFMigrationsHistory, not inferred from repository files.

## Refactoring and verification
Source retained byte-for-byte; no migration ID, namespace, schema operation, SQL literal, target model or historical metadata modified. Static comparison is the scope of verification. No database upgrade, rollback or runtime EF check executed. Any future schema correction must be separately approved, normally via a new migration rather than editing deployed history.
