# Git Rules — {{name}}

**NO AUTO-COMMIT OR AUTO-PUSH.** Never `git commit` or `git push` on your own; changes stay uncommitted until the user runs a shortcut below or asks in chat.

Branch model: `{{branch_flow}}`. `{{branches.production}}` is protected. Attribution and deploy rules: `.claude/CLAUDE.md`.

Never: force-push, `--no-verify`, merge a feature branch straight into `{{branches.production}}`, tag or delete branches unless asked. Verify `git remote -v` before network operations. Never stage `.env`, credentials or dumps{{#if local_only_text}} or local-only paths ({{local_only_text}}){{/if}}.

Protected branches and secret files are ask-first, not forbidden: the permission prompt appears, and once the user approves (prompt or explicit yes in chat) do it. `protected_push: block` and `secrets_access: deny` in `project.config.yml` make them hard refusals.

A shortcut is explicit approval for exactly its workflow, including its push to a protected branch: run `/merge-to-dev`, `/merge-to-main` and `/ship` rather than redirecting to a PR. Use a PR only for `/pr` or when the host rejects the push. Steps: `.claude/skills/<name>/SKILL.md` (manual-only):

`/commit` · `/push` · `/commit-push` · {{#if branches.integration}}`/merge-to-dev` · `/merge-to-main` · `/ship` · {{/if}}`/pr` · `/status` · `/sync` · `/doc-sync`
