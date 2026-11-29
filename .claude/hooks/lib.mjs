// Shared helpers for the generated project hooks (zero dependencies, Node 18+).
// Supports both Claude Code (snake_case stdin, exit 2 / hookSpecificOutput) and
// Antigravity (camelCase stdin with toolCall/conversationId, JSON decision/injectSteps on stdout).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let agyMode = false;

export function isAntigravity(input) {
  return Boolean(
    input && (
      input.toolCall !== undefined ||
      input.conversationId !== undefined ||
      input.transcriptPath !== undefined ||
      input.workspacePaths !== undefined ||
      input.hookEventName !== undefined
    ),
  );
}

export function readInput() {
  let raw = '';
  try { raw = fs.readFileSync(0, 'utf8'); } catch { /* no stdin */ }
  let parsed;
  try { parsed = JSON.parse(raw || '{}'); } catch { throw new Error('hook input is not valid JSON'); }
  agyMode = isAntigravity(parsed);
  return parsed;
}

export function toolArgs(input) {
  return (input && ((input.toolCall && input.toolCall.args) || input.tool_input)) || {};
}

export function projectRoot(input) {
  return process.env.CLAUDE_PROJECT_DIR || (input && Array.isArray(input.workspacePaths) && input.workspacePaths[0]) || (input && input.cwd) || process.cwd();
}

// Directory to run git in. Antigravity hooks start in .agents/, so prefer its workspace path over process.cwd().
export function workDir(input) {
  return (input && (input.cwd || (Array.isArray(input.workspacePaths) && input.workspacePaths[0]))) || process.cwd();
}

export function filePathOf(args) {
  return (args && (args.file_path || args.notebook_path || args.AbsolutePath || args.TargetFile || args.Path || args.path)) || '';
}

export function commandOf(args) {
  return String((args && (args.command || args.CommandLine)) || '');
}

export function loadConfig() {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'config.json');
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new Error(`cannot read ${file}`); }
}

// Blocks the tool call. Claude Code: stderr + exit 2. Antigravity: stdout JSON decision="deny" + exit 0.
export function block(message) {
  const reason = `Blocked by project hook: ${message}`;
  if (agyMode) {
    process.stdout.write(JSON.stringify({ decision: 'deny', reason }) + '\n');
    process.exit(0);
  }
  process.stderr.write(`${reason}\n`);
  process.exit(2);
}

// Defers to the user with a permission prompt.
export function ask(reason) {
  if (agyMode) {
    process.stdout.write(JSON.stringify({ decision: 'ask', reason }) + '\n');
    process.exit(0);
  }
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason } }) + '\n');
  process.exit(0);
}

// A crashing hook must not silently let the call through. Guards (security checks) fail closed.
// Escape hatch if a hook bug blocks your work: set HOOK_FAIL_OPEN=1. Non-guard hooks stay non-blocking.
export function run(main, { guard = false, event = 'PreToolUse' } = {}) {
  try {
    main();
    if (agyMode) {
      process.stdout.write(JSON.stringify(event === 'PreToolUse' ? { decision: 'allow' } : {}) + '\n');
    }
  } catch (e) {
    const closed = guard && process.env.HOOK_FAIL_OPEN !== '1';
    const msg = `Project hook error: ${e.message}. The check did not run${closed ? ', so the call is blocked (set HOOK_FAIL_OPEN=1 to bypass)' : ''}.`;
    if (agyMode) {
      if (event === 'PreToolUse') {
        process.stdout.write(JSON.stringify(closed ? { decision: 'deny', reason: msg } : { decision: 'allow' }) + '\n');
      } else {
        process.stdout.write('{}\n');
      }
      process.exit(0);
    }
    process.stderr.write(`${msg}\n`);
    process.exit(closed ? 2 : 1);
  }
}
