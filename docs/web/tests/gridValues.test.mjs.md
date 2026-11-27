# gridValues.test.mjs

[Source](../../../web/tests/gridValues.test.mjs) — baseline `f1da60e3c41a9bee0ff23f60e6934d83370d8a91`.

## Purpose and existing behavior
Six tests: isolated restore and missing collections, payload filters historical keys and emits empty collections, immutable removal, required grid/child error keys, local add/edit preserving order and other grid identity, collision/missing edit/100 row limit.

## Refactoring and verification
Source retained byte-for-byte. No SQL execution, dependency install, build, lint or test run. Final regression pending.
