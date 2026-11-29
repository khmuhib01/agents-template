# Git Rules — agents-template

**NO AUTO-COMMIT OR AUTO-PUSH.** Never `git commit` or `git push` on your own; changes stay uncommitted until the user runs a shortcut below or asks in chat.

Branch model: `muhib → dev → main`. `main` is protected. Attribution and deploy rules: `.claude/CLAUDE.md`.

Never: force-push, `--no-verify`, merge a feature branch straight into `main`, tag or delete branches unless asked. Verify `git remote -v` before network operations. Never stage `.env`, credentials or dumps or local-only paths (`.env`).

Protected branches and secret files are ask-first, not forbidden: the permission prompt appears, and once the user approves (prompt or explicit yes in chat) do it. `protected_push: block` and `secrets_access: deny` in `project.config.yml` make them hard refusals.

A shortcut is explicit approval for exactly its workflow, including its push to a protected branch: run `/merge-to-dev`, `/merge-to-main` and `/ship` rather than redirecting to a PR. Use a PR only for `/pr` or when the host rejects the push. Steps: `.claude/skills/<name>/SKILL.md` (manual-only):

`/commit` · `/push` · `/commit-push` · `/merge-to-dev` · `/merge-to-main` · `/ship` · `/pr` · `/status` · `/sync` · `/doc-sync`
