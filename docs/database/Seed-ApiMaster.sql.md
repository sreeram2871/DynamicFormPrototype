# Seed-ApiMaster.sql

[Source](../../database/Seed-ApiMaster.sql) — baseline `f1da60e3c41a9bee0ff23f60e6934d83370d8a91`.

## Purpose and existing behavior
Run after business migrations in intended database. Conditionally creates dbo.ApiMaster with identity ID, tenant/code/method unique constraint, URL and active default. Inserts six mappings per tenant from Categories/FormRecords union tenant 2, localhost:5196 versioned paths, only missing combinations. Does not update inactive or stale existing mappings; no explicit transaction. Never run blindly against shared database.

## Refactoring and verification
Source retained byte-for-byte. No SQL execution, dependency install, build, lint or test run. Final regression pending.
