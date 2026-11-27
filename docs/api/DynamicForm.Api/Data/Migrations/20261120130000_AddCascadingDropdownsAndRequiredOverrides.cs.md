# 20261120130000_AddCascadingDropdownsAndRequiredOverrides.cs

Source: [20261120130000_AddCascadingDropdownsAndRequiredOverrides.cs](../../../../../api/DynamicForm.Api/Data/Migrations/20261120130000_AddCascadingDropdownsAndRequiredOverrides.cs). Baseline: `bc33f987af166bd63c5d664f3d4eadcbf5669fd6`.

## Overview
Cascading selections and mandatory override. Migration 4 of 7 in the current business API repository.

## Dependencies and structure
Uses Microsoft.EntityFrameworkCore.Migrations (and System where historical date/time types are used), namespace DynamicForm.Api.Data.Migrations, partial Migration class AddCascadingDropdownsAndRequiredOverrides. The matching [designer](20261120130000_AddCascadingDropdownsAndRequiredOverrides.Designer.cs.md) supplies migration identity and target model. Up(MigrationBuilder) and Down(MigrationBuilder) register operations; EF generates and executes provider-specific SQL when migrating. The source is not a standalone script to run against an arbitrary database.

## Up — operations in source order
Creates Categories with tenant/Id alternate key; adds nullable CategoryId and CategoryDependentOptionId and required StudentStatus max 20 default Yes to FormRecords. Creates CategoryDependentOptions with identity Id, tenant/parent/Id alternate key, bounded option strings, order and active default; composite FK to Categories Restrict. Adds nullable RequiredOverride to dependencies. SQL gathers tenants from records/definitions plus 1 and 2, inserts General, Finance, Operations, Administration if absent, inserts distinct nonblank legacy category names, backfills CategoryId by tenant/name and seeds Operations PROD/QC/MAINT, Finance ACCOUNTS/BUDGET, Administration HR. Creates unique category tenant/name, unique child tenant/parent/value, active/order lookup and both record selection indexes; adds tenant-aware selection FKs Restrict.

## Down — rollback operations
Drops record selection FKs, child and parent tables, both selection indexes and four newly added columns (including RequiredOverride on dependencies).

## Data and schema considerations
Legacy text retained. No child ID backfill is performed. Existing long legacy category strings may exceed new Name length. Rollback removes categories, child options, student status and overrides. Null override retains base Required in application logic.

## Existing consumers and sequence
[Program.cs](../../../../../api/DynamicForm.Api/Program.cs) calls Database.MigrateAsync at startup. [AppDbContext](../AppDbContext.cs.md) documents current mappings rather than historical state. Predecessor: [20261119120000_AddDynamicFieldDependencies](20261119120000_AddDynamicFieldDependencies.cs.md). Successor: [20261120140000_SyncAppDbContextModel](20261120140000_SyncAppDbContextModel.cs.md). Applied state must be checked in the actual database's __EFMigrationsHistory, not inferred from repository files.

## Refactoring and verification
Source retained byte-for-byte; no migration ID, namespace, schema operation, SQL literal, target model or historical metadata modified. Static comparison is the scope of verification. No database upgrade, rollback or runtime EF check executed. Any future schema correction must be separately approved, normally via a new migration rather than editing deployed history.
