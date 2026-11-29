// PreToolUse(Read / view_file): stops whole-file reads of huge files and lockfiles (they burn context for little value).
// A read with offset/limit/pages (or StartLine/EndLine/ByteOffset in Antigravity) is always allowed for size checks.
// In Antigravity (which does not read .claude/settings.json), also enforces protect_secrets, local_only, and deny_heavy.
import fs from 'node:fs';
import path from 'node:path';
import { readInput, isAntigravity, toolArgs, projectRoot, filePathOf, loadConfig, block, ask, run } from './lib.mjs';

const LOCKFILES = new Set(['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'composer.lock', 'Cargo.lock', 'poetry.lock', 'uv.lock', 'Gemfile.lock', 'go.sum', 'bun.lock', 'Pipfile.lock']);

function matchesLocalOnly(rel, raw) {
  const pat = String(raw).trim().replace(/^\.?\//, '').toLowerCase();
  if (!pat || pat === '.env') return false;
  if (pat.endsWith('/')) return rel.startsWith(pat) || rel.includes('/' + pat);
  if (pat.startsWith('*')) return rel.endsWith(pat.slice(1));
  return rel === pat || rel.startsWith(pat + '/');
}

function isHeavyPath(rel) {
  if (/\.(min\.js|map)$/.test(rel)) return true;
  return /(^|\/)(vendor|node_modules|dist|build|\.next|\.venv|__pycache__|storage\/logs)\//.test(rel);
}

run(() => {
  const input = readInput();
  const ti = toolArgs(input);
  const file = filePathOf(ti);
  if (!file) return;
  const cfg = loadConfig();
  const root = projectRoot(input);
  const abs = path.resolve(input.cwd || root, file);

  if (isAntigravity(input)) {
    const real = (p) => { try { return fs.realpathSync(p); } catch { return p; } };
    const rels = [...new Set([path.relative(root, abs), path.relative(real(root), real(abs))])].map((r) => r.split(path.sep).join('/').toLowerCase());
    if (cfg.protectSecrets !== false) {
      const guard = (message) => (cfg.secretsAccess === 'deny' ? block(message) : ask(message));
      for (const rel of rels.filter((r) => !r.startsWith('..'))) {
        const base = path.posix.basename(rel);
        if ((/^\.env(\..+)?$/.test(base) && !/\.(example|sample|template|dist)$/.test(base)) || /\.(pem|key)$/.test(base) || /^(id_rsa|id_ed25519|\.(npmrc|netrc))/.test(base)) {
          guard(`${rel} holds secrets. Approve only if the agent should read it.`);
        }
        if ((cfg.localOnly || []).some((p) => matchesLocalOnly(rel, p))) {
          guard(`${rel} is a local-only path (git-ignored, may hold credentials or dumps). Approve only if the agent should read it.`);
        }
      }
    }
    if (cfg.denyHeavy !== false && rels.some((r) => !r.startsWith('..') && isHeavyPath(r))) {
      const msg = `${path.relative(root, abs)} is inside a heavy/generated folder (costs a lot of context). Approve only if the agent needs it.`;
      if (cfg.secretsAccess === 'deny') block(msg); else ask(msg);
    }
  }

  if (ti.offset !== undefined || ti.limit !== undefined || ti.pages !== undefined || ti.StartLine !== undefined || ti.EndLine !== undefined || ti.ByteOffset !== undefined) return;
  let size;
  try { const st = fs.statSync(abs); if (!st.isFile()) return; size = st.size; } catch { return; }
  const base = path.basename(abs);
  const kb = Math.round(size / 1024);
  if (LOCKFILES.has(base) && size > 4096) block(`${base} is a lockfile (${kb} KB). Use Grep for the package you need, or Read with offset/limit.`);
  const limitKb = Number(cfg.bigFileKb) || 0;
  if (limitKb > 0 && size > limitKb * 1024) block(`${base} is ${kb} KB (limit ${limitKb} KB, roughly ${Math.round(size / 4000)}k tokens). Use Grep to find what you need, then Read with offset/limit.`);
}, { guard: true });
