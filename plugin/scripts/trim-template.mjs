#!/usr/bin/env node
// Removes the parts of the studio template a product doesn't use, so no agent has to find and cut them later and no
// page describes something the app doesn't have. Run by setup-product.mjs from the architecture's `parts:` line.
//   node trim-template.mjs --dir <product repo> --uses db,auth,payments   (or --uses none)
// Markers in the template: a line holding `founder:<part>` is kept only when that part is used (`founder:!<part>`: only
// when it isn't; `founder:a,!b`: only when a is and b isn't). `founder:<part> {` ... `founder:}` does the same for a block. Kept
// lines lose their marker. Whole files and folders of a part are listed below.
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PARTS = {
  db: 'database and file storage (Supabase), and the feedback table that needs it',
  auth: 'sign-in and accounts',
  payments: 'payments (Stripe)',
  email: 'service emails (Resend)',
  analytics: 'product analytics (PostHog)',
  ratelimit: 'shared rate limits (Upstash)',
  captcha: 'bot protection (Turnstile)',
};
const FILES = {
  db: ['supabase', 'apps/web/app/api/feedback', 'apps/web/components/feedback-form.tsx', 'apps/web/lib/feedback.ts', 'apps/web/lib/feedback.test.ts', 'apps/web/lib/adapters/feedback-store.ts', 'docs/adr/0002-data-access-and-rls.md', '.github/workflows/backup.yml'],
  auth: ['docs/adr/0003-auth.md'],
  payments: [],
  email: ['apps/web/lib/adapters/email.ts'],
  analytics: ['apps/web/lib/adapters/analytics.ts'],
  ratelimit: ['apps/web/lib/adapters/ratelimit.ts', 'apps/web/lib/adapters/ratelimit.test.ts'],
  captcha: ['apps/web/lib/adapters/captcha.ts'],
};
const TEXT = /\.(ts|tsx|js|mjs|json|md|ya?ml|sql|css|example)$|^(CODEOWNERS|\.gitignore|\.env\.example)$/;
// Only the part names count: "/founder:build" in a comment is a command, not a marker.
const NAMES = Object.keys(PARTS).join('|');
const MARK = new RegExp(`founder:(!?(?:${NAMES})(?:,!?(?:${NAMES}))*(?![\\w-])|\\})(\\s*\\{)?`);
// The comment that carries a marker, in each syntax the template uses: removed from kept lines.
const COMMENT = /\s*(\{\/\*\s*founder:[^*]*\*\/\}|\/\*\s*founder:[^*]*\*\/|<!--\s*founder:[^>]*-->|\/\/\s*founder:.*$|#\s*founder:.*$|--\s*founder:.*$)/;

/** Which parts stay, after the dependencies between them: no database means no sign-in; the feedback table needs rate limits. */
export function resolveUses(list) {
  const uses = new Set(list.filter((p) => p !== 'none'));
  for (const p of uses) if (!PARTS[p]) throw new Error(`Unknown part "${p}". Parts: ${Object.keys(PARTS).join(', ')}, or none.`);
  if (!uses.has('db')) uses.delete('auth');
  if (uses.has('db')) uses.add('ratelimit');
  return uses;
}

/** The text with every marked line and block resolved for these parts. */
export function trimText(text, uses) {
  const keep = (expr) => expr.split(',').every((p) => (p.startsWith('!') ? !uses.has(p.slice(1)) : uses.has(p)));
  const out = []; const stack = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(MARK);
    if (!m) { if (stack.every(Boolean)) out.push(line); continue; }
    // Words after the end marker belong to the page: they were dropped with it, mid-sentence, in every product's Terms.
    if (m[1] === '}') { stack.pop(); const rest = line.replace(COMMENT, ''); if (rest.trim() && stack.every(Boolean)) out.push(`${line.match(/^\s*/)[0]}${rest.trim()}`); continue; }
    if (m[2]) { stack.push(stack.every(Boolean) && keep(m[1])); continue; }
    if (!stack.every(Boolean) || !keep(m[1])) continue;
    const kept = line.replace(COMMENT, '');
    if (kept.trim()) out.push(kept);
  }
  return out.join(text.includes('\r\n') ? '\r\n' : '\n');
}

function walk(dir, root = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules' || e.name === '.git') return [];
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p, root) : [p];
  });
}

/** Trims a product repo in place. Returns what was removed. */
export function trim(dir, list) {
  const uses = resolveUses(list);
  const dropped = Object.keys(PARTS).filter((p) => !uses.has(p));
  const removed = [];
  for (const p of dropped) for (const f of FILES[p]) if (existsSync(join(dir, f))) { rmSync(join(dir, f), { recursive: true, force: true }); removed.push(f); }
  let edited = 0;
  for (const file of walk(dir)) {
    const name = relative(dir, file).replace(/\\/g, '/');
    if (!TEXT.test(name.split('/').pop()) || statSync(file).size > 512 * 1024) continue;
    const text = readFileSync(file, 'utf8');
    if (!text.includes('founder:')) continue;
    const next = trimText(text, uses);
    if (next !== text) { writeFileSync(file, next, 'utf8'); edited++; }
  }
  // JSON can't carry markers.
  if (!uses.has('db')) {
    const pkg = join(dir, 'package.json');
    if (existsSync(pkg)) {
      const j = JSON.parse(readFileSync(pkg, 'utf8'));
      for (const k of Object.keys(j.scripts ?? {})) if (k.startsWith('db:')) delete j.scripts[k];
      writeFileSync(pkg, `${JSON.stringify(j, null, 2)}\n`);
    }
    const services = join(dir, 'product', 'services.json');
    if (existsSync(services)) {
      const j = JSON.parse(readFileSync(services, 'utf8'));
      j.services = (j.services ?? []).filter((s) => s.use !== 'supabase' && s.id !== 'supabase');
      if (j.commands) delete j.commands.seed;
      writeFileSync(services, `${JSON.stringify(j, null, 2)}\n`);
    }
  }
  return { uses: [...uses], dropped, removed, edited };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const argv = process.argv.slice(2);
  const get = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
  const dir = get('dir'); const usesArg = get('uses');
  if (!dir || usesArg === undefined) {
    console.error(`Usage: trim-template.mjs --dir <product repo> --uses <parts, comma-separated, or none>\nParts: ${Object.entries(PARTS).map(([k, v]) => `${k} (${v})`).join('; ')}`);
    process.exit(1);
  }
  try { console.log(JSON.stringify(trim(dir, usesArg.split(',').map((s) => s.trim()).filter(Boolean)), null, 1)); }
  catch (e) { console.error(e.message); process.exit(1); }
}
