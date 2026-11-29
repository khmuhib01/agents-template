---
description: Secure-by-default engineering
always_on: true
---

# Security

- Treat all external input as untrusted (params, headers, files, webhooks, messages, database content).
- Enforce authentication and authorization on the server boundary, not in the UI.
- Parameterized queries and framework escaping only; never concatenate input into SQL, shell or HTML.
- Uploads: validate content, size, type, location and ownership, not the extension.
- Secrets live in environment/config stores; never commit, log or paste them into examples. Reading `.env` or other secret files raises a permission prompt: just request it when the task needs it (no chat question first), and never print their values.
- Apply CSRF, CORS, rate limiting, secure cookies/sessions and security headers as the stack supports.
- Do not leak stack traces, tokens or internal ids to clients.
- Check provenance, known vulnerabilities and license before adding a dependency.
- Reporting a finding: exploitability, impact, evidence, practical fix. Never run destructive security tests without authorization.
