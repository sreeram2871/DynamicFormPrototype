# 20261112091126_AddTenantAndDynamicFieldTables.cs

Source: [20261112091126_AddTenantAndDynamicFieldTables.cs](../../../../../api/DynamicForm.Api/Data/Migrations/20261112091126_AddTenantAndDynamicFieldTables.cs). Baseline: `bc33f987af166bd63c5d664f3d4eadcbf5669fd6`.

## Overview
Tenant ownership and dynamic fields. Migration 2 of 7 in the current business API repository.

## Dependencies and structure
Uses Microsoft.EntityFrameworkCore.Migrations (and System where historical date/time types are used), namespace DynamicForm.Api.Data.Migrations, partial Migration class AddTenantAndDynamicFieldTables. The matching [designer](20261112091126_AddTenantAndDynamicFieldTables.Designer.cs.md) supplies migration identity and target model. Up(MigrationBuilder) and Down(MigrationBuilder) register operations; EF generates and executes provider-specific SQL when migrating. The source is not a standalone script to run against an arbitrary database.

## Up — operations in source order
Adds required FormRecords.TenantId with default 1; creates DynamicFieldDefinitions (identity Id; tenant, label nvarchar(450), title/type/format, required flag, nullable default, order) and DynamicFieldValues (identity Id; record, definition, tenant, nullable raw value). Creates unique record tenant, definition tenant/label and record/definition indexes and nonunique definition FK index. Seeds tenant 1 expiryDate (Calander, yyyy-mm-dd) and expiryTime (input, hh-mm-ss). Copies nonnull expiry dates with CONVERT style 23 and times with style 108 (seconds, no timezone conversion), then drops old columns.

## Down — rollback operations
Drops value and definition tables, tenant index and TenantId; re-adds nullable expiry date/time columns. Does not copy dynamic values back.

## Data and schema considerations
Unique TenantId can fail if multiple legacy records are assigned tenant 1. Date/time conversion preserves specified string precision, not necessarily all original fractional time precision. Down is lossy. The historical type token Calander is intentional preservation, not corrected.

## Existing consumers and sequence
[Program.cs](../../../../../api/DynamicForm.Api/Program.cs) calls Database.MigrateAsync at startup. [AppDbContext](../AppDbContext.cs.md) documents current mappings rather than historical state. Predecessor: [20261111105841_InitialCreate](20261111105841_InitialCreate.cs.md). Successor: [20261119120000_AddDynamicFieldDependencies](20261119120000_AddDynamicFieldDependencies.cs.md). Applied state must be checked in the actual database's __EFMigrationsHistory, not inferred from repository files.

## Refactoring and verification
Source retained byte-for-byte; no migration ID, namespace, schema operation, SQL literal, target model or historical metadata modified. Static comparison is the scope of verification. No database upgrade, rollback or runtime EF check executed. Any future schema correction must be separately approved, normally via a new migration rather than editing deployed history.
