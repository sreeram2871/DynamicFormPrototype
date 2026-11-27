# Seed-ConditionalFieldVisibility-Sample.sql

[Source](../../database/Seed-ConditionalFieldVisibility-Sample.sql) — baseline `f1da60e3c41a9bee0ff23f60e6934d83370d8a91`.

## Purpose and existing behavior
USE DynamicFormPrototype; GO; tenant 2 default. Stages eight definitions renewalDate, remarks, approvalRequired, department, escalationReason, managerApproval, financialApprovalDate, operationsReference; inserts missing tenant labels. Stages twelve priority/category triggers: Low renewalDate/remarks/approvalRequired; Medium renewalDate/department; High escalationReason/approvalRequired/managerApproval; Finance financialApprovalDate/department; Operations operationsReference/department. Inserts absent dependencies and reports all tenant rules ordered by parent/trigger/order. No explicit required override, existing records unchanged.

## Refactoring and verification
Source retained byte-for-byte. No SQL execution, dependency install, build, lint or test run. Final regression pending.
