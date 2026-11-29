---
description: Code quality standards
always_on: true
---

# Code Quality

- Match the project's language version, formatter, linter and naming; nearby code beats generic style.
- Focused functions; explicit types and domain names over `any`, vague names and hidden coercions.
- One home per business rule (not duplicated across UI, API, jobs, persistence); configuration stays out of business logic.
- Comments explain non-obvious constraints, never restate code. No opportunistic cleanup outside scope.
- Before finishing, review your diff for unrelated changes, debug output, temp files and formatting churn.
