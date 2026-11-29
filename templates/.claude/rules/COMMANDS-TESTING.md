# Commands and Testing — {{name}}

Commands and the test command: `.claude/CLAUDE.md` Workflow.
{{#if run_in_docker}}- Prefix every command with `{{exec_prefix}}`. If the stack is not running, say so; do not start long-running services without asking.
{{/if}}- Report exactly which commands ran and their results; never weaken, skip or delete a failing test to get green.
- Never run destructive database commands against shared or production data, or edit a deployed migration (add a new one).
