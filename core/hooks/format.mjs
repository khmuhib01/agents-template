// PostToolUse(Write|Edit|MultiEdit / replace_file_content|write_to_file): runs the project's format_command on the edited file.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readInput, toolArgs, projectRoot, filePathOf, loadConfig, run } from './lib.mjs';

run(() => {
  const input = readInput();
  const file = filePathOf(toolArgs(input));
  const cfg = loadConfig();
  if (!cfg.formatCommand || !file) return;
  const root = projectRoot(input);
  const abs = path.resolve(input.cwd || root, file);
  const rel = path.relative(root, abs).split(path.sep).join('/');
  if (!fs.existsSync(abs) || rel.startsWith('..') || /(^|\/)(node_modules|vendor)\//.test(rel)) return;
  // Never splice odd paths into a shell command. A backslash is the path separator on Windows, so it is only odd elsewhere.
  const oddPath = process.platform === 'win32' ? /["`$%^\r\n]/ : /["`$\\\r\n]/;
  if (oddPath.test(abs)) return;
  if (/[;&|`$<>\r\n]/.test(cfg.formatCommand)) return; // config is validated at init; re-check in case it was edited since
  const r = spawnSync(`${cfg.formatCommand} "${abs}"`, { shell: true, cwd: root, encoding: 'utf8', timeout: 60000 });
  if (r.status !== 0) {
    process.stderr.write(`format_command failed (exit ${r.status}) on ${rel}: ${String(r.stderr || r.stdout || '').slice(0, 500)}\n`);
    if (!input.toolCall) process.exit(1);
  }
}, { event: 'PostToolUse' });
