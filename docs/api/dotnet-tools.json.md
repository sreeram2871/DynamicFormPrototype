# dotnet-tools.json

[Source](../../api/dotnet-tools.json) — baseline `f1da60e3c41a9bee0ff23f60e6934d83370d8a91`.

## Purpose and existing behavior
Manifest version 1, isRoot true, dotnet-ef 10.0.15, command dotnet-ef, rollForward false. Preserve path and pinned tool version; actual discovery depends on tooling invocation context.

## Refactoring and verification
Source retained byte-for-byte. No SQL execution, dependency install, build, lint or test run. Final regression pending.
