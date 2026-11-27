# Seed-CascadingDropdowns-ConditionalMandatory.sql

[Source](../../database/Seed-CascadingDropdowns-ConditionalMandatory.sql) — baseline `f1da60e3c41a9bee0ff23f60e6934d83370d8a91`.

## Purpose and existing behavior
USE DynamicFormPrototype; GO; tenant variable defaults 2. Inserts missing General/Finance/Operations/Administration categories and six dependent options (PROD/QC/MAINT, ACCOUNTS/BUDGET, HR). Table variables stage designation and organizationType definitions/options and four rules: studentstatus No requires designation; Architect/Other require organizationType; Developer makes optional. Joins definitions by tenant and label, inserts missing rule keys, selects active rules with COALESCE effective required. Existing rows not updated or reactivated; no explicit transaction.

## Refactoring and verification
Source retained byte-for-byte. No SQL execution, dependency install, build, lint or test run. Final regression pending.
