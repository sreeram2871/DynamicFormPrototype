# 20261124120000_AddFormComponentValues.cs

Source: [20261124120000_AddFormComponentValues.cs](../../../../../api/DynamicForm.Api/Data/Migrations/20261124120000_AddFormComponentValues.cs). Baseline: `bc33f987af166bd63c5d664f3d4eadcbf5669fd6`.

## Overview
Reusable component persistence. Migration 6 of 7 in the current business API repository.

## Dependencies and structure
Uses Microsoft.EntityFrameworkCore.Migrations (and System where historical date/time types are used), namespace DynamicForm.Api.Data.Migrations, partial Migration class AddFormComponentValues. The matching [designer](20261124120000_AddFormComponentValues.Designer.cs.md) supplies migration identity and target model. Up(MigrationBuilder) and Down(MigrationBuilder) register operations; EF generates and executes provider-specific SQL when migrating. The source is not a standalone script to run against an arbitrary database.

## Up — operations in source order
Adds AK_FormRecords_TenantId_Id, creates FormComponentValues with identity Id, required tenant/record IDs, ComponentKey and InstanceKey max 100, required ValuesJson nvarchar(max), primary key and composite tenant/record FK Cascade. Adds CK_FormComponentValues_ValuesJson (ISJSON([ValuesJson]) = 1) and unique tenant/record/instance index. No component backfill.

## Down — rollback operations
Drops FormComponentValues first, then record alternate key.

## Data and schema considerations
Down deletes all saved component values; JSON validity is not dictionary shape validation. No GridKey or DisplayOrder yet. Unique instance identity belongs to record and tenant.

## Existing consumers and sequence
[Program.cs](../../../../../api/DynamicForm.Api/Program.cs) calls Database.MigrateAsync at startup. [AppDbContext](../AppDbContext.cs.md) documents current mappings rather than historical state. Predecessor: [20261120140000_SyncAppDbContextModel](20261120140000_SyncAppDbContextModel.cs.md). Successor: [20261124180000_AddGridOwnership](20261124180000_AddGridOwnership.cs.md). Applied state must be checked in the actual database's __EFMigrationsHistory, not inferred from repository files.

## Refactoring and verification
Source retained byte-for-byte; no migration ID, namespace, schema operation, SQL literal, target model or historical metadata modified. Static comparison is the scope of verification. No database upgrade, rollback or runtime EF check executed. Any future schema correction must be separately approved, normally via a new migration rather than editing deployed history.
