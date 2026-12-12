#!/usr/bin/env node
// A mutation sample: do the tests notice when the code is wrong? It makes small, deliberate bugs (one at a time) in
// the code a build changed, flips a comparison, an "and", a sum, a true, and runs the tests that came with the build.
// A bug no test notices (a survivor) marks a weak test. The script finds survivors; the reviewer judges which matter.
//   node mutate.mjs --since <commit> [--dir .] [--max 12] [--tests a.test.ts,b.test.ts] [--services <services.json>]
//   (--services: when run in a copy of the repo whose knowledge folder lives elsewhere)
//   → { mutants, killed, rate, survivors: [{ file, line, from, to }], skipped }
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, posix, resolve } from 'node:path';
import { fail, parseArgs, productDir } from './lib.mjs';

const args = parseArgs();
const dir = resolve(args.dir ?? '.');
const max = Number(args.max ?? 12);
if (!args.since) fail('Usage: mutate.mjs --since <commit> [--dir .] [--max 12] [--tests a,b]');

const sh = (line) => {
  const r = spawnSync(line, { cwd: dir, shell: true, encoding: 'utf8', timeout: 5 * 60_000, maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, CI: '1', NEXT_TELEMETRY_DISABLED: '1' } });
  return { code: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
};
const lines = (s) => String(s).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const services = (() => { try { return JSON.parse(readFileSync(args.services ? resolve(String(args.services)) : join(productDir(dir), 'services.json'), 'utf8')); } catch { return {}; } })();
const c = services.commands ?? {};
const quote = (f) => `"${f}"`;
const withFiles = (line, files) => line.replace('{files}', files.map(quote).join(' ')).replace('{names}', files.map((f) => quote(basename(f))).join(' '));

const changed = lines(spawnSync(`git diff --name-only ${args.since} HEAD`, { cwd: dir, shell: true, encoding: 'utf8' }).stdout);
const isTest = (f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f) || /(^|\/)(e2e|tests?|__tests__)\//.test(f);
// The unit tests in the repo (browser specs aside), and which files each one imports, by path: a relative import is
// resolved from the test's folder, an alias (@/lib/x, ~/x) matches by its path's end.
const noExt = (f) => f.replace(/\.[cm]?[jt]sx?$/, '').replace(/\/index$/, '');
const unitTests = args.tests ? lines(String(args.tests).replace(/,/g, '\n'))
  : lines(spawnSync('git ls-files "*.test.*"', { cwd: dir, shell: true, encoding: 'utf8' }).stdout).filter((f) => /\.test\.[cm]?[jt]sx?$/.test(f) && !/(^|\/)e2e\//.test(f));
const importsOf = (t) => {
  let text = ''; try { text = readFileSync(join(dir, t), 'utf8'); } catch { return []; }
  return [...text.matchAll(/(?:from|import\(|vi\.mock\()\s*['"]([^'"]+)['"]/g)].map((m) => m[1]).filter((s) => /^[.@~#/]/.test(s))
    .map((s) => (s.startsWith('.') ? { exact: noExt(posix.normalize(posix.join(posix.dirname(t), s))) } : { end: `/${noExt(s.replace(/^[@~#]\/?/, ''))}` }));
};
const testImports = unitTests.map((t) => ({ t, imports: importsOf(t) }));
const testsFor = (f) => testImports.filter(({ imports }) => imports.some((i) => (i.exact ? i.exact === noExt(f) : `/${noExt(f)}`.endsWith(i.end)))).map(({ t }) => t);
// Only code a unit test imports: a component checked only by browser tests would "survive" every mutation and say
// nothing about the unit tests' strength.
const sources = changed.filter((f) => /\.[cm]?[jt]sx?$/.test(f) && !isTest(f) && !/\.d\.ts$|config\.|(^|\/)(scripts|\.artifacts|dist|\.next)\//.test(f) && existsSync(join(dir, f)) && testsFor(f).length);
const tests = [...new Set(sources.flatMap(testsFor))];

const out = { mutants: 0, killed: 0, rate: null, survivors: [], skipped: '' };
const done = () => { out.rate = out.mutants ? Math.round((out.killed / out.mutants) * 100) / 100 : null; console.log(JSON.stringify(out, null, 1)); process.exit(0); };
// Only committed files are touched, so git can always put one back.
if (lines(spawnSync(`git status --porcelain -- ${sources.map(quote).join(' ') || '.none'}`, { cwd: dir, shell: true, encoding: 'utf8' }).stdout).length) { out.skipped = 'uncommitted changes in the files to mutate'; done(); }
if (!sources.length || !tests.length) { out.skipped = !sources.length ? 'no changed source files' : 'no unit test imports them'; done(); }
const command = c.testFiles ? withFiles(c.testFiles, tests) : c.test;
if (!command) { out.skipped = 'services.json has no test command'; done(); }
if (sh(command).code !== 0) { out.skipped = 'the tests fail without any mutation'; done(); }

// The mutations: small, always-valid swaps. Comments, imports, types and strings are left alone.
const OPS = [
  [/===/, '!=='], [/!==/, '==='], [/(?<![<>=!])<=(?!=)/, '<'], [/(?<![<>=!])>=(?!=)/, '>'],
  [/&&/, '||'], [/\|\|/, '&&'], [/(?<=\w|\))\s\+\s(?=[\w(])/, ' - '], [/(?<=\w|\))\s-\s(?=[\w(])/, ' + '],
  [/\btrue\b/, 'false'], [/\bfalse\b/, 'true'], [/\bMath\.max\b/, 'Math.min'], [/\bMath\.min\b/, 'Math.max'],
];
const skipLine = (l) => /^\s*(\/\/|\*|\/\*|import\b|export\s+(type|interface)\b|type\s|interface\s)/.test(l) || /console\./.test(l);
const strip = (l) => l.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, (m) => '_'.repeat(m.length)); // so a swap never lands in a string

// Every place a mutation fits, then an even spread across them (the same sample each run).
const spots = [];
for (const f of sources) {
  const text = readFileSync(join(dir, f), 'utf8');
  text.split('\n').forEach((l, i) => {
    if (skipLine(l)) return;
    const bare = strip(l);
    for (const [re, to] of OPS) { const m = bare.match(re); if (m) spots.push({ file: f, i, at: m.index, len: m[0].length, from: m[0].trim(), to: to.trim(), sub: to }); }
  });
}
const step = Math.max(1, spots.length / max);
const sample = [];
for (let k = 0; k < spots.length && sample.length < max; k += step) sample.push(spots[Math.floor(k)]);

// Stopped halfway: the file being mutated goes back as it was.
let current = null;
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { if (current) writeFileSync(current.path, current.original); process.exit(130); });
for (const s of sample) {
  const path = join(dir, s.file);
  const original = readFileSync(path, 'utf8');
  current = { path, original };
  const all = original.split('\n');
  const l = all[s.i];
  all[s.i] = l.slice(0, s.at) + s.sub + l.slice(s.at + s.len);
  try {
    writeFileSync(path, all.join('\n'));
    const r = sh(c.testFiles ? withFiles(c.testFiles, testsFor(s.file)) : command); // only the tests that import this file
    out.mutants += 1;
    if (r.code !== 0) out.killed += 1;
    else out.survivors.push({ file: s.file, line: s.i + 1, from: s.from, to: s.to, code: l.trim().slice(0, 120) });
  } finally { writeFileSync(path, original); }
}
done();
