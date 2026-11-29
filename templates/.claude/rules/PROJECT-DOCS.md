# Documentation — {{name}}

- Tracked docs: {{docs_list}}; update them when setup, commands or behavior change, at ship time via `doc-sync` (`/commit-push`{{#if branches.integration}}, `/merge-to-dev`, `/ship`{{/if}}), not on small edits.
{{#if local_only_list}}- Local-only, never commit or copy secrets from: {{local_only_text}}.
{{/if}}- Do not create new doc files unless asked. Language: {{docs_language}}.
