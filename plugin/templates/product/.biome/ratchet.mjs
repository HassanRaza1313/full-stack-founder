#!/usr/bin/env node
// The lint ratchet: a rule added to code that already breaks it starts as a warning, with today's count of
// violations as its baseline (.biome/baseline.json). From then on the count may only go down: CI fails when it rises.
// When a rule's count reaches 0 it becomes an error again, and the baseline forgets it.
//   node .biome/ratchet.mjs            → checks the counts against the baseline (CI runs this)
//   node .biome/ratchet.mjs --init     → records today's counts and turns each rule with violations into a warning
//   node .biome/ratchet.mjs --update   → lowers the baseline to today's counts (and restores rules that reached 0)
// RATCHET_LINT_CMD replaces the lint command (it must print Biome's --reporter=github lines).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const baselineFile = join(here, 'baseline.json');
const mode = process.argv.includes('--init') ? 'init' : process.argv.includes('--update') ? 'update' : 'check';

const lint = process.env.RATCHET_LINT_CMD
  || `${existsSync(join(root, 'pnpm-lock.yaml')) ? 'pnpm exec biome' : 'npx --no-install biome'} lint --reporter=github --max-diagnostics=none .`;
const r = spawnSync(lint, { cwd: root, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
// One line per diagnostic: ::error title=lint/suspicious/noExplicitAny,file=…::message, or title=plugin with
// "<rule-id>: …" leading the message for our own GritQL rules.
// Output through the streams (the product's lint bans console).
const say = (text) => process.stdout.write(`${text}\n`);
const warn = (text) => process.stderr.write(`${text}\n`);
const counts = {};
for (const m of out.matchAll(/^::(error|warning) title=([^,]+),[^\n]*?::(.*)$/gm)) {
  const rule = m[2] === 'plugin' ? (m[3].match(/^([\w-]+):/)?.[1] ?? 'plugin') : m[2].replace(/^lint\//, '');
  counts[rule] = (counts[rule] ?? 0) + 1;
}
if (r.status !== 0 && !Object.keys(counts).length) { warn(`The lint didn't run:\n${out.trim().split('\n').slice(-10).join('\n')}`); process.exit(2); }

const baseline = (() => { try { return JSON.parse(readFileSync(baselineFile, 'utf8')); } catch { return {}; } })();
const save = (b) => writeFileSync(baselineFile, `${JSON.stringify(Object.fromEntries(Object.entries(b).sort()), null, 1)}\n`);

/** A rule's severity: our GritQL rules in their .grit file, Biome's own in biome.json. */
function setSeverity(rule, level) {
  const grit = join(here, `${rule}.grit`);
  if (existsSync(grit)) {
    const text = readFileSync(grit, 'utf8');
    writeFileSync(grit, text.replace(/severity = "(error|warn)"/, `severity = "${level}"`));
    return;
  }
  const [group, name] = rule.split('/');
  const file = join(root, 'biome.json');
  if (!group || !name || !existsSync(file)) return;
  const j = JSON.parse(readFileSync(file, 'utf8'));
  j.linter ??= {};
  j.linter.rules ??= {};
  const rules = j.linter.rules;
  rules[group] ??= {};
  const g = rules[group];
  const cur = g[name];
  g[name] = cur && typeof cur === 'object' ? { ...cur, level } : level;
  writeFileSync(file, `${JSON.stringify(j, null, 2)}\n`);
}

if (mode === 'init') {
  const next = { ...baseline };
  for (const [rule, n] of Object.entries(counts)) if (n > 0 && !(rule in next)) { next[rule] = n; setSeverity(rule, 'warn'); }
  save(next);
  const added = Object.keys(next).filter((k) => !(k in baseline));
  say(added.length ? `Ratcheted: ${added.map((k) => `${k} (${next[k]} today, may only go down)`).join(', ')}` : 'Nothing to ratchet: no rule has existing violations.');
  process.exit(0);
}

const rose = Object.entries(counts).filter(([rule, n]) => n > (baseline[rule] ?? 0));
if (mode === 'check') {
  if (rose.length) {
    warn(`New lint problems (the count may only go down):\n${rose.map(([rule, n]) => `- ${rule}: ${n}, was ${baseline[rule] ?? 0}`).join('\n')}\nFix the new ones: \`pnpm check\` lists them.`);
    process.exit(1);
  }
  const fell = Object.keys(baseline).filter((k) => (counts[k] ?? 0) < baseline[k]);
  say(fell.length ? `OK, and lower: ${fell.map((k) => `${k} ${counts[k] ?? 0} (was ${baseline[k]})`).join(', ')}. Run with --update to lock it in.` : 'OK: no rule has more problems than before.');
  process.exit(0);
}

// update: lower the baseline; a rule at 0 is an error again.
const next = {};
for (const [rule, n] of Object.entries(baseline)) {
  const now = Math.min(n, counts[rule] ?? 0);
  if (now > 0) next[rule] = now; else setSeverity(rule, 'error');
}
save(next);
const cleared = Object.keys(baseline).filter((k) => !(k in next));
say(`Baseline: ${Object.entries(next).map(([k, n]) => `${k} ${n}`).join(', ') || 'empty'}${cleared.length ? `. Back to errors: ${cleared.join(', ')}` : ''}.`);
if (rose.length) { warn(`Higher than the baseline (not raised): ${rose.map(([k, n]) => `${k} ${n}`).join(', ')}`); process.exit(1); }
