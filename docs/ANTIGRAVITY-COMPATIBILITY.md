# Antigravity Compatibility Guide

Authoritative reference for generating and maintaining `.agents/` customizations in `agents-template` so that **Claude Code** (`.claude/`) and **Antigravity** (`.agents/`) both work reliably from one source of truth.

> Audience: Claude Code, Antigravity, and human maintainers modifying `init.mjs`, `lib/antigravity.mjs`, `core/rules/`, `core/agents/`, `core/skills/`, `core/hooks/`, or `templates/`.

---

## 1. Architecture & Single Source of Truth

- **`.claude/` is the canonical source.** `init.mjs` writes core and rendered template files to `.claude/` first.
- **`.agents/` is a derived, git-ignored mirror** regenerated on every non-dry `init.mjs` run (`agents_mirror: true`, default on):
  - `.agents/skills` → **symlink** to `../.claude/skills` (directory junction on Windows).
  - `.agents/rules/` → **real directory** of converted `.md` files (every `.claude/rules/*.md`, including user-authored project rules).
  - `.agents/agents/` → **real directory** of converted `.md` files (every `.claude/agents/*.md`).
  - `.agents/hooks.json` → **generated JSON** wiring Antigravity lifecycle events to the shared scripts in `.claude/hooks/`.
- **Pure converter:** All format conversions live in `lib/antigravity.mjs` (zero dependencies, side-effect-free).
- **CI `--check` invariance:** `.agents/` is git-ignored (`/.agents/rules`, `/.agents/skills`, `/.agents/agents`, `/.agents/hooks.json`), so `init.mjs` writes `.agents/` inside `if (!DRY)` without recording it in `.claude/.template-hashes.json` or `stats`. This ensures `node init.mjs --check` passes in CI where `.agents/` does not exist, and local re-runs stay idempotent (`0 created, 0 updated`).
- **Legacy migration:** Older versions symlinked `.agents/rules` and `.agents/agents` to `../.claude/...`. `init.mjs` detects symlinks on those paths and safely unlinks them before creating real directories.

---

## 2. Root Instructions (`AGENTS.md`)

- Placed at the project root (and optionally subdirectories).
- Plain Markdown with **no frontmatter**. Always loaded by Antigravity from CWD up to the repo root.
- Works identically in Antigravity and Codex; no conversion needed.

---

## 3. Rules (`.agents/rules/*.md`)

**Never symlink `.agents/rules` to `.claude/rules`.** Antigravity silently drops rules with Claude-style or missing frontmatter.

### Required Antigravity Frontmatter

| Rule type | Claude Code (`.claude/rules/`) | Antigravity (`.agents/rules/`) |
|---|---|---|
| Always-on | `always_on: true` or no frontmatter | `trigger: always_on` |
| File-scoped (glob) | `paths:` YAML list (may contain `{a,b}`) | `trigger: glob` + one quoted, comma-separated `globs:` string (no braces) |
| Model-decided | — | `trigger: model_decision` + `description:` |

### Conversion Rules (`convertRuleToAntigravity` in `lib/antigravity.mjs`)

1. If a rule already declares `trigger:`, leave it untouched.
2. If a rule has no frontmatter (e.g., `ARCHITECTURE.md`, `COMMANDS-TESTING.md`, `GIT-SHORTCUTS.md`, `PROJECT-DOCS.md`), prepend:
   ```yaml
   ---
   trigger: always_on
   ---
   ```
3. If a rule has `always_on: true` (or `alwaysApply: true`) and no `paths:`/`globs:`, replace it with `trigger: always_on` (preserving `description:` if present).
4. If a rule has `paths:` (e.g., `TESTING.md`):
   - Emit `trigger: glob`.
   - **Expand all `{a,b}` brace groups** (Antigravity does not support brace expansion): `**/*.{test,spec}.*` → `**/*.test.*, **/*.spec.*`.
   - Prefix workspace-relative paths without leading `**/`, `/`, or `*` with `**/` (e.g., `src/**/*.ts` → `**/src/**/*.ts`).
   - Emit a single **double-quoted**, comma-separated `globs:` string (not a YAML list). Antigravity requires quotes around patterns starting with `*`, otherwise YAML reads `*` as an alias and the rule is dropped.
5. **Size limits:** Antigravity caps each rule file at **24 KB** and shares a **20,000-token** aggregate rules budget. Keep rules concise.

---

## 4. Subagents (`.agents/agents/*.md`)

**Never symlink `.agents/agents` to `.claude/agents`.** Antigravity silently rejects subagents that declare Claude model names (`model: sonnet`, `opus`, `haiku`), and does not recognize Claude tool names (`Read`, `Glob`, `Grep`, `Bash`).

### Required Antigravity Frontmatter (`convertAgentToAntigravity` in `lib/antigravity.mjs`)

```yaml
---
name: code-reviewer
description: "..."
subagent: true
mainAgent: false
tools: [view_file, find_by_name, list_dir, grep_search]
---
```

### Conversion Rules

1. **Drop `model:` and `color:`** — Claude model aliases cause Antigravity to skip the entire agent file.
2. **Always set `subagent: true` and `mainAgent: false`.**
3. **Always set `tools:` as a YAML array** — in Antigravity, omitting `tools:` restricts the subagent to a small read-only default set (unlike Claude Code, where omitting `tools:` grants all tools).
4. **Tool name mapping** (names from Antigravity's hooks/subagents docs; an unknown name in `tools:` can hang the subagent):

| Claude Code `tools:` | Antigravity `tools:` |
|---|---|
| *(omitted — full access)* | `view_file, grep_search, find_by_name, list_dir, replace_file_content, multi_replace_file_content, write_to_file, run_command, manage_task, search_web, read_url_content` |
| `Read` | `view_file` |
| `Glob` | `find_by_name`, `list_dir` |
| `Grep` | `grep_search` |
| `Edit`, `MultiEdit` | `replace_file_content`, `multi_replace_file_content` |
| `NotebookEdit` | `replace_file_content` |
| `Write` | `write_to_file` |
| `Bash` | `run_command`, `manage_task` |
| `WebSearch` | `search_web` |
| `WebFetch` | `read_url_content` |

5. Deduplicate mapped tool names while preserving order. Keep the Markdown body as the system prompt.

---

## 5. Skills (`.agents/skills/`)

- **Keep `.agents/skills` as a symlink** to `../.claude/skills`.
- `SKILL.md` uses the same format in both tools:
  - `name` (required, must match the folder name)
  - `description` (required, non-empty)
  - `disable-model-invocation: true` (optional; keeps manual slash commands like `/commit`, `/push`, `/ship` out of the auto-invocation list in both tools).

---

## 6. Lifecycle Hooks (`.agents/hooks.json` & `core/hooks/`)

Antigravity **does not read `.claude/settings.json`** (`permissions`, `hooks`, `statusLine`). All Antigravity hooks are configured in `.agents/hooks.json` and share the same scripts in `.claude/hooks/*.mjs`.

### `.agents/hooks.json` Structure (`buildAntigravityHooksJson` in `lib/antigravity.mjs`)

- Top-level keys are named hooks (e.g., `"guard-bash"`, `"guard-secrets"`).
- **Tool events (`PreToolUse`, `PostToolUse`) are grouped** with `matcher` (regex on tool name) and `hooks`:
  - `guard-bash` → `PreToolUse`, `matcher: "run_command"`
  - `guard-secrets` → `PreToolUse`, `matcher: "replace_file_content|multi_replace_file_content|write_to_file"`
  - `guard-read` → `PreToolUse`, `matcher: "view_file"`
  - `format` → `PostToolUse`, same matcher as `guard-secrets`
- **Non-tool events (`SessionStart`, `PreInvocation`, `PostInvocation`, `Stop`) are flat arrays** of handler objects (no `matcher` wrapper):
  - `context-nudge` → `PreInvocation`
  - `session-context` → `SessionStart`
- **Script paths:** Antigravity does not document the hook working directory, so `init.mjs` writes the **absolute** path of `.claude/hooks/<script>.mjs` (the file is git-ignored, so this is safe).
- **CRITICAL — Always use `process.execPath`, never bare `node`:** Antigravity runs command hooks via non-login `sh -c` (or `cmd /c` on Windows), where version managers (`nvm`, `fnm`, `volta`) are **not** on `PATH`. Bare `node` fails with exit 127 (`node: not found`) and blocks every tool call! Passing `process.execPath` from `init.mjs` writes the exact resolved Node binary path into the git-ignored `.agents/hooks.json`.

### Dual-Schema Hook Contract (`core/hooks/lib.mjs`)

Every hook script in `core/hooks/` must support both protocols via `core/hooks/lib.mjs`:

| Aspect | Claude Code | Antigravity |
|---|---|---|
| Detection | `tool_input`, `session_id`, `transcript_path` (snake_case) | `toolCall`, `conversationId`, `transcriptPath`, `workspacePaths`, `hookEventName` (camelCase) |
| Tool args | `input.tool_input` (`command`, `file_path`, `content`, `new_string`, `offset`/`limit`/`pages`) | `input.toolCall.args` (`CommandLine`; `AbsolutePath` for `view_file`; `TargetFile` + `CodeContent`/`ReplacementContent`/`ReplacementChunks[]` for edits; `StartLine`/`EndLine`) |
| Project root | `CLAUDE_PROJECT_DIR` or `input.cwd` | `input.workspacePaths[0]` or `input.cwd` |
| Allow (`PreToolUse`) | empty stdout, exit `0` | `{"decision":"allow"}`, exit `0` |
| Deny (`PreToolUse`) | message on stderr, exit `2` | `{"decision":"deny","reason":"..."}`, exit `0` |
| Ask (`PreToolUse`) | `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"..."}}`, exit `0` | `{"decision":"ask","reason":"..."}`, exit `0` |
| `PostToolUse` | empty stdout, exit `0` (or `1` on error) | `{}`, exit `0` |
| `PreInvocation` (user-only notice) | `{"systemMessage":"..."}` | `{"injectSteps":[{"systemMessage":{"systemMessage":"","metadata":{"user_markdown":"..."}}}]}` |
| `SessionStart` (model context) | `{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"..."}}` | `{"injectSteps":[{"systemMessage":{"systemMessage":"..."}}]}` |

- **Read permissions in Antigravity:** Because Antigravity ignores `.claude/settings.json` `permissions.deny`/`ask`, `core/hooks/guard-read.mjs` checks `protectSecrets`, `secretsAccess`, `localOnly`, and `denyHeavy` (from `.claude/hooks/config.json`) when running in Antigravity mode.
- **Early returns in hook scripts:** Always use `return;` instead of `process.exit(0);` inside `run(...)` so `lib.mjs` can emit the required Antigravity JSON (`{"decision":"allow"}` or `{}`) on normal exit.

---

## 7. Maintainer Checklist

Whenever you add or modify rules, agents, skills, or hooks in `agents-template`:

1. **New/edited rule** in `core/rules/` or `templates/.claude/rules/`: verify `convertRuleToAntigravity` produces valid `trigger: always_on` or `trigger: glob` with brace-free `globs:`.
2. **New/edited agent** in `core/agents/`: if you introduce a new Claude tool name in `tools:`, add its Antigravity mapping in `TOOL_MAP` inside `lib/antigravity.mjs`.
3. **New/edited hook** in `core/hooks/`:
   - Use `lib.mjs` helpers (`readInput`, `toolArgs`, `projectRoot`, `filePathOf`, `commandOf`, `block`, `ask`, `run`) and `return` (not `process.exit(0)`).
   - Register the Antigravity event & matcher in `buildAntigravityHooksJson` (`lib/antigravity.mjs`).
4. **Tests:** Add/update assertions in the `[antigravity mirror]` suite of `test.mjs`, then run:
   ```bash
   node build-plugin.mjs --check
   node test.mjs
   ```
