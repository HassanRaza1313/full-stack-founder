#!/usr/bin/env node
// What to replay after a change: the unit tests always, and only the founder conversations the change can reach.
//   node tests/what-to-test.mjs [--base origin/main] [--files a,b] [--release] [--json]
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CROSSES, EXTRA, READERS, RELEASE, SAFETY, SHARED, SKILLS } from './stages.mjs';
const ALL = new Set([...Object.values(SKILLS).flatMap(([, c]) => c), ...SHARED, ...SAFETY, ...RELEASE, ...EXTRA, ...Object.values(CROSSES)]);

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const plugin = join(repo, 'plugin');
const read = (f) => { try { return readFileSync(join(plugin, f), 'utf8'); } catch { return ''; } };
const files = (d) => (existsSync(join(plugin, d)) ? readdirSync(join(plugin, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : [`${d}/${e.name}`])) : []);
const code = (f) => (/\.mjs$/.test(f) ? read(f).replace(/^\s*(\/\/|\*|\/\*).*$/gm, '') : read(f)); // a comment isn't a use

/** Every file a skill uses: its own folder, the scripts and references it names, and the ones those name. */
function uses(skill) {
  const known = [...files('scripts'), ...files('references')];
  const seen = new Set(files(`skills/${skill}`)); const queue = [...seen];
  while (queue.length) {
    const text = code(queue.pop());
    // A reference goes by its folder too: `architecture.md` alone is the product's own file.
    for (const f of known) if (!seen.has(f) && new RegExp(`(^|[^\\w-])${(f.startsWith('references/') ? f : basename(f)).replace(/\./g, '\\.')}(?![\\w-])`).test(text)) { seen.add(f); if (f.startsWith('scripts/')) queue.push(f); }
  }
  return seen;
}
let table;
function readers(file) {
  const fixed = Object.keys(READERS).find((k) => file.startsWith(k));
  if (fixed) return READERS[fixed];
  const own = file.match(/^skills\/([^/]+)\//)?.[1];
  if (own) return SKILLS[own] ? [own] : [];
  // build.mjs is Build's, whoever else asks it something.
  const namesake = file.match(/^scripts\/([^/]+)\.mjs$/)?.[1];
  if (SKILLS[namesake]) return [namesake];
  // A bundled expert skill, or an agent: whoever names it.
  const name = file.match(/^vendor\/[^/]+\/([^/]+)\//)?.[1] ?? file.match(/^agents\/([^/]+)\.md$/)?.[1];
  if (name) return Object.keys(SKILLS).filter((s) => files(`skills/${s}`).some((f) => new RegExp(`(^|[^\\w-])${name}(?![\\w-])`).test(read(f))));
  table ??= Object.fromEntries(Object.keys(SKILLS).map((s) => [s, uses(s)]));
  return Object.keys(table).filter((s) => table[s].has(file));
}

/** @returns {{ replay: string[], why: string[], untested: string[] }} */
export function whatToTest(changed, { release = false } = {}) {
  const replay = new Set(); const why = []; const untested = new Set();
  const add = (cases, reason) => { cases.forEach((c) => replay.add(c)); why.push(`${reason}: ${cases.join(', ') || 'none'}`); };
  for (const path of changed.map((f) => f.replace(/\\/g, '/'))) {
    if (!path.startsWith('plugin/') || /^plugin\/(\.claude-plugin|assets)\/|\/LICENSE|vendor\.json$/.test(path)) continue;
    const file = path.slice('plugin/'.length);
    if (/hooks|secret-check|guard/.test(file)) { add([...SAFETY, ...SHARED], `${file} is a guard or a hook`); continue; }
    if (file === 'scripts/handoffs.mjs' || file === 'references/stages.md') { add(Object.values(CROSSES), `${file} is where the stages meet`); continue; }
    const by = readers(file);
    const stages = [...new Set(by.map((s) => SKILLS[s][0]))];
    // Nobody found, or most stages: every stage may feel it.
    if (!by.length || stages.length > 4) { add(SHARED, `${file} is shared (${by.length ? `${stages.length} stages use it` : 'no skill found that names it'})`); continue; }
    // A tool the stages use is theirs; the front door names nearly everything, so it counts only when it's alone.
    const real = by.some((s) => SKILLS[s][0] !== 'Run') ? by.filter((s) => SKILLS[s][0] !== 'Run') : by;
    for (const s of real) if (!SKILLS[s][1].length) untested.add(s);
    // The handoff onward: from the last stage of the ones that share this file.
    const last = Object.keys(CROSSES).filter((k) => real.some((s) => SKILLS[s][0] === k)).pop();
    add([...new Set([...real.flatMap((s) => SKILLS[s][1]), ...(last ? [CROSSES[last]] : [])])], `${file} (${real.join(', ')})`);
  }
  if (release) add(RELEASE, 'a release');
  if (changed.some((f) => /plugin[\\/](skills[\\/]build[\\/]|scripts[\\/]build\.mjs)/.test(f))) why.push(`for a big change to Build, by choice (the dearest ones): ${EXTRA.join(', ')}`);
  return { replay: [...replay].sort(), why, untested: [...untested] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const value = (k) => { const i = args.indexOf(k); return i < 0 ? undefined : args[i + 1]; };
  const git = (...a) => { const r = spawnSync('git', a, { cwd: repo, encoding: 'utf8' }); if (r.status !== 0) { console.error(r.stderr.trim()); process.exit(1); } return r.stdout.split(/\r?\n/).filter(Boolean); };
  const changed = value('--files')?.split(',') ?? [...git('diff', '--name-only', `${value('--base') ?? 'origin/main'}...HEAD`), ...git('diff', '--name-only', 'HEAD'), ...git('ls-files', '--others', '--exclude-standard')];
  const r = whatToTest([...new Set(changed)], { release: args.includes('--release') });
  if (args.includes('--json')) console.log(JSON.stringify(r, null, 1));
  else console.log(['Always: node --test tests/*.test.mjs', '', r.replay.length ? `Replay ${r.replay.length} of ${ALL.size} conversations: node tests/flows/run.mjs --run <name> --only ${r.replay.join(',')}` : 'No conversation to replay.', ...r.why.map((w) => `- ${w}`),
    ...(r.untested.length ? ['', `No conversation plays: ${r.untested.join(', ')}. Try ${r.untested.length > 1 ? 'them' : 'it'} by hand, or with tests/smoke.mjs.`] : [])].join('\n'));
}
