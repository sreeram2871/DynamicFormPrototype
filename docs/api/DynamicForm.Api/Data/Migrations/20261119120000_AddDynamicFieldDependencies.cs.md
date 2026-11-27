# 20261119120000_AddDynamicFieldDependencies.cs

Source: [20261119120000_AddDynamicFieldDependencies.cs](../../../../../api/DynamicForm.Api/Data/Migrations/20261119120000_AddDynamicFieldDependencies.cs). Baseline: `bc33f987af166bd63c5d664f3d4eadcbf5669fd6`.

## Overview
Conditional field rules. Migration 3 of 7 in the current business API repository.

## Dependencies and structure
Uses Microsoft.EntityFrameworkCore.Migrations (and System where historical date/time types are used), namespace DynamicForm.Api.Data.Migrations, partial Migration class AddDynamicFieldDependencies. The matching [designer](20261119120000_AddDynamicFieldDependencies.Designer.cs.md) supplies migration identity and target model. Up(MigrationBuilder) and Down(MigrationBuilder) register operations; EF generates and executes provider-specific SQL when migrating. The source is not a standalone script to run against an arbitrary database.

## Up — operations in source order
Adds nullable OptionsJson to definitions and alternate key (TenantId, Id). Creates DynamicFieldDependencies with identity Id, tenant, parent field key max 100, trigger max 200, definition ID, DisplayOrder default 1 and IsActive default true. Composite tenant/definition FK restricts deletion. Creates unique tenant/parent/trigger/definition index and lookup tenant/parent/trigger/active index. SQL seeds priority=Medium rules from existing definitions where absent, retaining their order.

## Down — rollback operations
Drops rule table, definition alternate key and OptionsJson.

## Data and schema considerations
Seed applies to definitions existing at migration time; not a general ongoing rule generator. The Down path removes conditional configuration and options. RequiredOverride does not exist yet. Later sync adds FK lookup index.

## Existing consumers and sequence
[Program.cs](../../../../../api/DynamicForm.Api/Program.cs) calls Database.MigrateAsync at startup. [AppDbContext](../AppDbContext.cs.md) documents current mappings rather than historical state. Predecessor: [20261112091126_AddTenantAndDynamicFieldTables](20261112091126_AddTenantAndDynamicFieldTables.cs.md). Successor: [20261120130000_AddCascadingDropdownsAndRequiredOverrides](20261120130000_AddCascadingDropdownsAndRequiredOverrides.cs.md). Applied state must be checked in the actual database's __EFMigrationsHistory, not inferred from repository files.

## Refactoring and verification
Source retained byte-for-byte; no migration ID, namespace, schema operation, SQL literal, target model or historical metadata modified. Static comparison is the scope of verification. No database upgrade, rollback or runtime EF check executed. Any future schema correction must be separately approved, normally via a new migration rather than editing deployed history.
