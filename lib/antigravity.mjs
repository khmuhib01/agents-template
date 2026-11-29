// Pure Antigravity (.agents/) converters — zero dependencies, side-effect-free.
// Converts Claude Code rules, agents, and hook configs into Antigravity's native formats.

// Antigravity's real tool names (antigravity.google/docs/hooks, /docs/subagents). An unknown name in a subagent's
// tools: list can hang the subagent, so only these are ever emitted.
const AGY_TOOLS = ['view_file', 'grep_search', 'find_by_name', 'list_dir', 'replace_file_content', 'multi_replace_file_content', 'write_to_file', 'run_command', 'manage_task', 'search_web', 'read_url_content'];

const TOOL_MAP = {
  read: ['view_file'],
  glob: ['find_by_name', 'list_dir'],
  grep: ['grep_search'],
  edit: ['replace_file_content', 'multi_replace_file_content'],
  multiedit: ['replace_file_content', 'multi_replace_file_content'],
  notebookedit: ['replace_file_content'],
  write: ['write_to_file'],
  bash: ['run_command', 'manage_task'],
  websearch: ['search_web'],
  webfetch: ['read_url_content'],
  ...Object.fromEntries(AGY_TOOLS.map((t) => [t, [t]])),
};

const ALL_ANTIGRAVITY_TOOLS = AGY_TOOLS;

function splitFrontmatter(text) {
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  if (!text.startsWith('---' + nl)) return { nl, fm: null, body: text };
  const end = text.indexOf(nl + '---', 3);
  if (end < 0) return { nl, fm: null, body: text };
  const after = end + nl.length + 3;
  // Must be followed by newline or EOF
  if (after < text.length && text[after] !== '\r' && text[after] !== '\n') return { nl, fm: null, body: text };
  const fm = text.slice(3 + nl.length, end);
  let body = text.slice(after);
  if (body.startsWith(nl)) body = body.slice(nl.length);
  return { nl, fm, body };
}

function unquote(s) {
  const t = String(s || '').trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1);
  return t;
}

// Expands simple {a,b,c} brace groups recursively (Antigravity globs do not support brace expansion).
export function expandBraces(pattern) {
  const m = pattern.match(/\{([^{}]+)\}/);
  if (!m) return [pattern];
  const prefix = pattern.slice(0, m.index);
  const suffix = pattern.slice(m.index + m[0].length);
  const parts = m[1].split(',').map((p) => p.trim()).filter(Boolean);
  return parts.flatMap((p) => expandBraces(prefix + p + suffix));
}

function normalizeGlob(raw) {
  const g = unquote(raw).trim();
  if (!g) return [];
  return expandBraces(g).map((p) => {
    if (p.startsWith('**/') || p.startsWith('/') || p.startsWith('*')) return p;
    return '**/' + p.replace(/^\.\//, '');
  });
}

function parseListField(fm, key) {
  const lines = fm.split(/\r?\n/);
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(new RegExp(`^${key}:\\s*(.*)$`));
    if (!m) continue;
    const rest = m[1].trim();
    if (rest.startsWith('[') && rest.endsWith(']')) {
      for (const item of rest.slice(1, -1).split(',')) {
        const v = unquote(item);
        if (v) out.push(v);
      }
      break;
    }
    if (rest) {
      for (const item of rest.split(',')) {
        const v = unquote(item);
        if (v) out.push(v);
      }
      break;
    }
    for (let j = i + 1; j < lines.length; j++) {
      const item = lines[j].match(/^\s+-\s+(.+)$/);
      if (!item) break;
      out.push(unquote(item[1]));
    }
    break;
  }
  return out;
}

function getScalarField(fm, key) {
  const m = fm.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
  return m ? m[1].trim() : '';
}

// Converts a Claude Code rule markdown file to Antigravity's .agents/rules/ format.
export function convertRuleToAntigravity(text) {
  const { nl, fm, body } = splitFrontmatter(text);
  if (fm === null) {
    const cleanBody = body.startsWith(nl) ? body : nl + body;
    return `---${nl}trigger: always_on${nl}---${nl}${cleanBody}`;
  }
  // Already uses Antigravity's trigger key: leave untouched.
  if (/^trigger:/m.test(fm)) return text;

  const desc = getScalarField(fm, 'description');
  const paths = [...parseListField(fm, 'paths'), ...parseListField(fm, 'globs')];
  const outFm = [];
  if (paths.length) {
    const globs = [...new Set(paths.flatMap(normalizeGlob))];
    outFm.push('trigger: glob');
    if (desc) outFm.push(`description: ${desc}`);
    outFm.push(`globs: ${JSON.stringify(globs.join(', '))}`);
  } else {
    outFm.push('trigger: always_on');
    if (desc) outFm.push(`description: ${desc}`);
  }
  return `---${nl}${outFm.join(nl)}${nl}---${nl}${body}`;
}

// Maps Claude Code agent tools list to Antigravity native tool names.
export function mapAgentTools(rawTools) {
  if (!rawTools || !rawTools.length) return [...ALL_ANTIGRAVITY_TOOLS];
  const mapped = [];
  for (const t of rawTools) {
    const key = String(t).trim().toLowerCase();
    const targets = TOOL_MAP[key];
    if (!targets) continue;
    for (const name of targets) if (!mapped.includes(name)) mapped.push(name);
  }
  return mapped.length ? mapped : ['view_file'];
}

// Converts a Claude Code subagent markdown file to Antigravity's .agents/agents/ format.
export function convertAgentToAntigravity(fallbackName, text) {
  const { nl, fm, body } = splitFrontmatter(text);
  const name = (fm && unquote(getScalarField(fm, 'name'))) || fallbackName;
  let desc = fm ? getScalarField(fm, 'description') : '';
  if (!desc) {
    const firstLine = body.split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith('#'));
    desc = JSON.stringify(firstLine || `${name} subagent`);
  }
  const rawTools = fm ? parseListField(fm, 'tools') : [];
  const tools = mapAgentTools(rawTools);

  const outFm = [
    `name: ${name}`,
    `description: ${desc}`,
    'subagent: true',
    'mainAgent: false',
    `tools: [${tools.join(', ')}]`,
  ];
  return `---${nl}${outFm.join(nl)}${nl}---${nl}${body}`;
}

// Builds Antigravity's .agents/hooks.json object from the desired hook scripts.
// The hook working directory is not documented by Antigravity, so scripts are referenced by absolute path.
// Pass nodeBin (e.g. process.execPath) so non-login shells (nvm/fnm/volta) always find node.
export function buildAntigravityHooksJson(scripts, nodeBin = 'node', hooksDir = '../.claude/hooks') {
  const set = new Set(scripts);
  const bin = /[\s/\\]/.test(nodeBin) ? `"${nodeBin}"` : nodeBin;
  const dir = String(hooksDir).replace(/\\/g, '/').replace(/\/$/, '');
  const cmd = (s) => `${bin} "${dir}/${s}.mjs"`;
  const EDITS = 'replace_file_content|multi_replace_file_content|write_to_file';
  const hooks = {};
  if (set.has('guard-bash')) {
    hooks['guard-bash'] = {
      PreToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: cmd('guard-bash') }] }],
    };
  }
  if (set.has('guard-secrets')) {
    hooks['guard-secrets'] = {
      PreToolUse: [{ matcher: EDITS, hooks: [{ type: 'command', command: cmd('guard-secrets') }] }],
    };
  }
  if (set.has('guard-read')) {
    hooks['guard-read'] = {
      PreToolUse: [{ matcher: 'view_file', hooks: [{ type: 'command', command: cmd('guard-read') }] }],
    };
  }
  if (set.has('format')) {
    hooks.format = {
      PostToolUse: [{ matcher: EDITS, hooks: [{ type: 'command', command: cmd('format') }] }],
    };
  }
  if (set.has('context-nudge')) {
    hooks['context-nudge'] = {
      PreInvocation: [{ type: 'command', command: cmd('context-nudge') }],
    };
  }
  if (set.has('session-context')) {
    hooks['session-context'] = {
      SessionStart: [{ type: 'command', command: cmd('session-context') }],
    };
  }
  return hooks;
}
