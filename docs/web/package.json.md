# package.json

[Source](../../web/package.json) — baseline `f1da60e3c41a9bee0ff23f60e6934d83370d8a91`.

## Purpose and existing behavior
Private ESM web package 0.0.0. dev vite; build tsc -b && vite build; lint oxlint; preview vite preview. React/react-dom ^19.3.1, TypeScript ~7.0.2, Vite ^8.3.6 and existing types/plugin/lint dependencies. No test script; Node tests direct.

## Refactoring and verification
Source retained byte-for-byte. No SQL execution, dependency install, build, lint or test run. Final regression pending.
