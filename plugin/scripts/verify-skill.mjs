#!/usr/bin/env node
// Writes the product's own verification skill, .claude/skills/verify-app/SKILL.md (pstack's idea: check the real thing
// the same way every time). It knows how this product starts, is seeded and is checked; the skeleton fills its key
// flows. Every ticket, QA pass and release check uses it, so no agent works out how to check the app again.
//   node verify-skill.mjs [--dir .] [--force] | --dir . --flows .artifacts/build/flows.md | --dir . --features
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { parseArgs, productDir } from './lib.mjs';

const args = parseArgs();
const dir = resolve(args.dir ?? '.');
const file = join(dir, '.claude', 'skills', 'verify-app', 'SKILL.md');
// --flows <file>: fills "Key flows" from `- <flow>: <route> → <action> → <result>` lines. Agents can't edit files
// under .claude/, so the skeleton writes the flows to a file and this puts them in.
if (args.flows) {
  const flows = readFileSync(resolve(dir, String(args.flows)), 'utf8').split(/\r?\n/).filter((l) => /^- \S/.test(l));
  if (!flows.length) { console.error('No flows in that file: one `- <flow>: <route> → <what to do> → <what you should see>` line each.'); process.exit(1); }
  if (!existsSync(file)) { console.error('No verification skill yet: run verify-skill.mjs --dir . first.'); process.exit(1); }
  const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  // Flows add up across builds: a flow with the same name is replaced, every other one stays, the placeholder goes.
  const name = (l) => l.replace(/^- /, '').split(':')[0].trim().toLowerCase();
  const next = text.replace(/^## Key flows\n[^\n]*\n(?:- [^\n]*\n)*/m, (m) => {
    const [head, intro] = m.split('\n');
    const kept = m.split('\n').slice(2).filter((l) => /^- \S/.test(l) && !/^- \(to fill\)/.test(l) && !flows.some((f) => name(f) === name(l)));
    return `${head}\n${intro}\n${[...kept, ...flows].join('\n')}\n`;
  });
  writeFileSync(file, next, 'utf8');
  console.log(JSON.stringify({ ok: true, file: file.slice(dir.length + 1), flows: flows.length }, null, 1));
  process.exit(0);
}
// --features: writes "## Feature map", every screen as a user finds it (Potato's feature map), from the code alone: each
// page route, its heading, and the links that lead to it. So "the thing in the sidebar is broken" maps to a route.
if (args.features) {
  if (!existsSync(file)) { console.error('No verification skill yet: run verify-skill.mjs --dir . first.'); process.exit(1); }
  const map = featureMap(dir);
  const section = `## Feature map\nEvery screen, as a user reaches it (written by verify-skill.mjs --features from the code; don't edit by hand):\n${map.length ? map.map((f) => `- \`${f.route}\`: ${f.title}${f.from.length ? ` · reached from ${f.from.slice(0, 3).join(', ')}` : ''}`).join('\n') : '- (no pages found)'}\n\n`;
  const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const next = /^## Feature map\n/m.test(text) ? text.replace(/^## Feature map\n[\s\S]*?(?=^## )/m, section) : text.replace(/^## Key flows/m, `${section}## Key flows`);
  writeFileSync(file, next, 'utf8');
  console.log(JSON.stringify({ ok: true, file: file.slice(dir.length + 1), screens: map.length }, null, 1));
  process.exit(0);
}
if (existsSync(file) && !args.force) { console.log(JSON.stringify({ ok: true, file: file.slice(dir.length + 1), written: false, why: 'already there (--force to rewrite)' }, null, 1)); process.exit(0); }
const services = (() => { try { return JSON.parse(readFileSync(join(productDir(dir), 'services.json'), 'utf8')); } catch { return {}; } })();
const c = services.commands ?? {};
const name = (() => { try { return readFileSync(join(dir, 'README.md'), 'utf8').match(/^#\s+(.+)$/m)?.[1].trim(); } catch { return null; } })() ?? basename(dir);
const web = Boolean(c.url);
const code = (s) => (s ? `\`${s}\`` : '(none in services.json yet)');

const body = `---
name: verify-app
description: How to start, check and click through ${name}, and what counts as proof. Use before calling any change to ${name} done, when checking a bug, and before a release.
---

# Verify ${name}

Nothing is done on anyone's word: a change is done when this check passes on the real app, with the proof saved. \`<plugin>\` is the Full Stack Founder plugin folder your brief names.

## Start and check, in one call
${web ? `\`node "<plugin>/scripts/app-check.mjs" --label <ticket or step> --routes <the routes your change touches>\`

It starts the app with ${code(c.dev)} (or uses the one already running at ${code(c.url)}), loads each route, checks health, screenshots each at 1440×900 and 390×844, stops the app, and answers PASS, ISSUES or BLOCKED. The proof is in \`.artifacts/<date>/evidence/<label>/\`.` : `This product has no web address in services.json. Run ${code(c.test)} and ${code(c.check)}, then run it the way a user would (${code(c.dev)}) and save the output to \`.artifacts/<date>/evidence/<label>/\`.`}

${c.seed ? `- Seed data: ${code(c.seed)}\n` : ''}- Tests: ${code(c.test)} · Lint and types: ${code(c.check)}${c.typecheck ? ` · ${code(c.typecheck)}` : ''}

## Key flows
The few journeys that must always work, each as steps a person would take (the skeleton fills these from the spec's user stories; QA adds any that broke):
- (to fill) <flow>: <route> → <what to do> → <what you should see>

To click through one: \`playwright-cli open <url>\`, then the steps, a screenshot at the end (\`playwright-cli screenshot --filename .artifacts/<date>/evidence/<label>/<flow>.png\`). Screenshots and short lookups only, never whole-page dumps.

## Proof
Write \`.artifacts/build/evidence/<ticket>.md\` (or the step's own file):
\`\`\`
status: PASS | ISSUES | BLOCKED
checked: <date>, <commit>
tests: <passed>/<total>
proof: <the evidence folder, the screenshots that show the change>
notes: <what isn't covered, in one line>
\`\`\`

## Bugs and refactors
- **A bug:** reproduce it first (a failing test, or these steps failing), confirm the cause, fix, then the same steps again. "Couldn't reproduce" is not a pass.
- **A refactor:** pin today's behaviour with a test first; it must pass before and after.

## Clean up
\`app-check.mjs\` stops what it started. Anything else you started, stop it.${c.seed ? ' Leave no test data in the seed.' : ''}
`;
mkdirSync(join(dir, '.claude', 'skills', 'verify-app'), { recursive: true });
writeFileSync(file, body, 'utf8');
console.log(JSON.stringify({ ok: true, file: file.slice(dir.length + 1), written: true, web }, null, 1));

/** Next.js app-router pages (apps/web/app, app or src/app): route, heading, and the links that point to it. */
function featureMap(root) {
  const appDir = ['apps/web/app', 'src/app', 'app'].map((d) => join(root, d)).find((d) => existsSync(d));
  if (!appDir) return [];
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' || e.name.startsWith('.') ? [] : walk(join(d, e.name))) : [join(d, e.name)]));
  const files = walk(appDir);
  const pages = files.filter((f) => /[\\/]page\.[jt]sx?$/.test(f));
  const sources = [...files, ...(existsSync(join(appDir, '..', 'components')) ? walk(join(appDir, '..', 'components')) : [])].filter((f) => /\.[jt]sx$/.test(f));
  const text = Object.fromEntries(sources.map((f) => [f, readFileSync(f, 'utf8')]));
  return pages.map((f) => {
    const segs = relative(appDir, f).split(/[\\/]/).slice(0, -1).filter((s) => !/^\(.*\)$/.test(s)).map((s) => s.replace(/^\[(.+)\]$/, ':$1'));
    const route = `/${segs.join('/')}`;
    const body = readFileSync(f, 'utf8');
    const h1 = body.match(/<h1[^>]*>([^<{]+)</)?.[1]?.trim().replace(/&rsquo;|&#39;/g, "'").replace(/&amp;/g, '&') || body.match(/title:\s*["'`]([^"'`]+)/)?.[1] || segs.at(-1) || 'Home';
    const from = [];
    for (const [src, t] of Object.entries(text)) {
      if (src === f) continue;
      for (const m of t.matchAll(/href=\{?["'`]([^"'`#?]+)[^>]*>([^<{]*)</g)) if (m[1] === route && m[2].trim()) from.push(`"${m[2].trim()}" (${relative(root, src).replace(/\\/g, '/')})`);
    }
    return { route, title: h1, from: [...new Set(from)] };
  }).sort((a, b) => a.route.localeCompare(b.route));
}
