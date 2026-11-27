# 20261124180000_AddGridOwnership.cs

Source: [20261124180000_AddGridOwnership.cs](../../../../../api/DynamicForm.Api/Data/Migrations/20261124180000_AddGridOwnership.cs). Baseline: `bc33f987af166bd63c5d664f3d4eadcbf5669fd6`.

## Overview
Grid ownership and legacy address conversion. Migration 7 of 7 in the current business API repository.

## Dependencies and structure
Uses Microsoft.EntityFrameworkCore.Migrations (and System where historical date/time types are used), namespace DynamicForm.Api.Data.Migrations, partial Migration class AddGridOwnership. The matching [designer](20261124180000_AddGridOwnership.Designer.cs.md) supplies migration identity and target model. Up(MigrationBuilder) and Down(MigrationBuilder) register operations; EF generates and executes provider-specific SQL when migrating. The source is not a standalone script to run against an arbitrary database.

## Up — operations in source order
Adds nullable GridKey nvarchar(100) and nonnull DisplayOrder int default 0. SQL updates only rows with GridKey null, exact binary-collation ComponentKey address and InstanceKey primaryAddress/shippingAddress. Assigns addresses grid, order 1/2 and JSON addressType Primary/Shipping through JSON_MODIFY. Adds nonunique tenant/record/grid/order index; retains instance unique index.

## Down — rollback operations
SQL throws 51000 if any nonnull grid ownership is outside original address grid/component/instance combination. Throws 51001 if address type differs from expected legacy mapping. Removes addressType from matched legacy JSON objects, then drops grid lookup index, GridKey and DisplayOrder.

## Data and schema considerations
Guarded rollback is not a universal inverse: it refuses incompatible new rows or changed types; removal of addressType and order can lose information, and existing pre-migration addressType values are overwritten by Up. Never force rollback to bypass guards. Unrelated standalone instances are not converted.

## Existing consumers and sequence
[Program.cs](../../../../../api/DynamicForm.Api/Program.cs) calls Database.MigrateAsync at startup. [AppDbContext](../AppDbContext.cs.md) documents current mappings rather than historical state. Predecessor: [20261124120000_AddFormComponentValues](20261124120000_AddFormComponentValues.cs.md). Latest migration in this baseline. Applied state must be checked in the actual database's __EFMigrationsHistory, not inferred from repository files.

## Refactoring and verification
Source retained byte-for-byte; no migration ID, namespace, schema operation, SQL literal, target model or historical metadata modified. Static comparison is the scope of verification. No database upgrade, rollback or runtime EF check executed. Any future schema correction must be separately approved, normally via a new migration rather than editing deployed history.
