---
disable-model-invocation: true
name: test
description: "Use when the user says /test or asks to run tests, lint, type checks, or the build."
---
Inspect project manifests and docs to identify test, lint, typecheck, and build commands. Run the narrowest relevant checks first, then broader checks when appropriate. Do not invent commands or install dependencies without approval. Diagnose failures; do not weaken tests. Report exact commands and results.
