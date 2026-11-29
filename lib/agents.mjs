// Pure helpers for the "which coding agents do you use" choice (zero dependencies, side-effect-free).
export const AGENT_TARGETS = ['claude', 'antigravity', 'codex'];

const ALIASES = { claude: 'claude', 'claude-code': 'claude', antigravity: 'antigravity', agy: 'antigravity', gemini: 'antigravity', codex: 'codex' };

// "claude, codex" | ['claude','codex'] | "all" -> { list, bad }. An empty or missing value gives an empty list.
export function parseAgents(value) {
  const raw = Array.isArray(value) ? value : String(value ?? '').split(/[\s,]+/);
  const list = []; const bad = [];
  for (const item of raw.map((x) => String(x).trim().toLowerCase()).filter(Boolean)) {
    if (item === 'all') { for (const t of AGENT_TARGETS) if (!list.includes(t)) list.push(t); continue; }
    const t = ALIASES[item];
    if (!t) bad.push(item); else if (!list.includes(t)) list.push(t);
  }
  return { list: AGENT_TARGETS.filter((t) => list.includes(t)), bad };
}

// Menu answer ("1,3", "2", "all", "claude codex") -> { list, bad }.
export function parseAnswer(answer) {
  const names = String(answer ?? '').split(/[\s,]+/).filter(Boolean).map((x) => (/^[1-3]$/.test(x) ? AGENT_TARGETS[Number(x) - 1] : x));
  return parseAgents(names);
}

// Agents with no `agents:` key keep the old behaviour: Claude plus the mirrors, unless a *_mirror flag turns one off.
export function effectiveAgents(cfg, flagValue) {
  const src = flagValue !== undefined ? flagValue : cfg.agents;
  if (src !== undefined && src !== '' && !(Array.isArray(src) && !src.length)) return parseAgents(src).list;
  return AGENT_TARGETS.filter((t) => t === 'claude' || (t === 'antigravity' ? cfg.agents_mirror !== false : cfg.codex_mirror !== false));
}

export const MENU = [
  'Which coding agent(s) will you use in this project?',
  '  1) Claude Code   (.claude/)',
  '  2) Antigravity   (.agents/)',
  '  3) Codex         (.codex/)',
  '  all) every one of them',
].join('\n');
