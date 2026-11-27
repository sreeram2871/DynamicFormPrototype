# componentMetadata.test.mjs

[Source](../../../web/tests/componentMetadata.test.mjs) — baseline `f1da60e3c41a9bee0ff23f60e6934d83370d8a91`.

## Purpose and existing behavior
Eight Node tests: independent instance keys/no mutation, legacy primitives, malformed definitions/duplicates/nesting, required and optional activation, serialize/restore independent components, explicit empty optional and legacy response, scoped API dependency bindings with mock executor, missing/cyclic dependency rejection. Uses componentMetadata, formValidation, dynamicOptions, formValues.

## Refactoring and verification
Source retained byte-for-byte. No SQL execution, dependency install, build, lint or test run. Final regression pending.
