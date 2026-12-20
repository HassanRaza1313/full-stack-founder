// Flow tests: what the cases (cases/*.mjs) use to set up and look at the disk. Every look is at what a founder would
// find: files, commits, the product's state, the build runner's record, the plugin's own done check.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIXTURES, useFixture } from './fixtures.mjs';

const plugin = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'plugin');
export const check = (name, ok, detail = '') => ({ check: name, ok: Boolean(ok), detail: ok ? '' : String(detail).slice(0, 300) });
export const read = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
export const json = (f) => { try { return JSON.parse(read(f)); } catch { return null; } };

/** The case starts from fixture `name` (copied once; on a resume, only its cwd and env are restored). */
export const from = (name, extra) => async (ctx) => { await useFixture(name, ctx); if (extra) await extra(ctx); };
/** Adds the vibe coder's app folder (Desktop/Party Planner) to a case's sandbox. */
export const withPartyPlanner = async (ctx) => {
  const dest = join(ctx.work, 'Desktop', 'Party Planner');
  if (!existsSync(dest)) cpSync(join(FIXTURES, 'party-planner-code', 'Desktop', 'Party Planner'), dest, { recursive: true });
};

export const tally = (ctx) => join(ctx.work, 'products', 'tiny-tally');
export const git = (dir, ...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' }).stdout.trim();
export const ledger = (dir) => json(join(dir, '.artifacts', 'build', 'run.json'));
export const gh = (ctx) => json(ctx.env.FAKEGH_STATE) ?? { repos: {}, issues: [], calls: [] };
export function walk(dir, depth = 5) {
  if (depth < 0 || !existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name === 'node_modules' || e.name === '.git' ? [] : e.isDirectory() ? walk(join(dir, e.name), depth - 1) : [join(dir, e.name)]));
}
/** The plugin's own done check for a stage: { ok, missing }. */
export function done(stage, dir, env) {
  const r = spawnSync(process.execPath, [join(plugin, 'scripts', 'done.mjs'), stage, '--dir', dir], { env, encoding: 'utf8' });
  try { return JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); } catch { return { ok: false, missing: [{ what: r.stdout + r.stderr }] }; }
}
/** Specs written during the case: the newest spec.md under product/features. */
export function newestSpec(dir) {
  // Where Pocock's to-spec puts it: product/features/<x>/spec.md, or docs/specs/<n>-<name>.md (C6).
  const specs = [...walk(join(dir, 'product', 'features')).filter((f) => f.endsWith('spec.md')),
    ...walk(join(dir, 'docs', 'specs')).filter((f) => f.endsWith('.md'))].sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  return specs[0] ?? '';
}
export const frontMatter = (text) => (String(text).match(/^---\r?\n([\s\S]*?)\r?\n---/) ?? [])[1] ?? '';
/** Docker containers running now (names), or null when Docker isn't running. */
export function containers() {
  const r = spawnSync('docker ps --format "{{.Names}}"', { shell: true, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.split(/\r?\n/).filter(Boolean) : null;
}
export const today = () => new Date().toLocaleDateString('en-CA');
