# componentDraft.test.mjs

[Source](../../../web/tests/componentDraft.test.mjs) — baseline `f1da60e3c41a9bee0ff23f60e6934d83370d8a91`.

## Purpose and existing behavior
Three Node tests: scoped defaults and required row despite optional grid; edit isolation, cascade clearing, stable original ID and historical key retention; mandatory/static/API validation with mocked loaded option. Imports node:test, strict assert and componentDraft helpers. No network or DB.

## Refactoring and verification
Source retained byte-for-byte. No SQL execution, dependency install, build, lint or test run. Final regression pending.
