#!/usr/bin/env node
// The outer loop: what keeps going wrong across this product's builds and checks, and the rule that would stop it.
// Reads every build's runner ledger (.artifacts/build*/run.json), its review files and verify's findings, groups them
// by kind, and proposes a rule (a lint rule, a check, a test habit) for any kind seen twice or more that has no rule yet.
// Accepted rules are recorded in docs/engineering.md's "## Learned rules", so they aren't proposed again.
//   node learn.mjs [--dir .]                   → { builds, proposals: [{ kind, seen, examples, rule }] }
//   node learn.mjs --accept <kind> [--dir .]   → records it as a learned rule, and the builder task that makes it real
//   --offline: skip reading the founder's pull request comments (gh)
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from './lib.mjs';

const args = parseArgs();
const dir = resolve(args.dir ?? '.');
const read = (p) => { try { return readFileSync(p, 'utf8').replace(/^﻿/, ''); } catch { return ''; } };
const art = join(dir, '.artifacts');

// Kinds of mistake, and the rule that prevents each: enforced in code where it can be, not left to a review.
export const KINDS = [
  { kind: 'raw-styles', match: /raw colou?r|hex colou?r|#[0-9a-f]{3,8}\b|hard-?coded (colou?r|size|px)|not (using )?the tokens?/i, rule: 'Lint: no raw colours or pixel sizes outside the theme file (a Biome GritQL rule), so screens use DESIGN.md\'s tokens.' },
  { kind: 'loose-types', match: /\bany\b type|explicit any|`any`|as unknown as|non-null assertion|type assertion/i, rule: 'Lint: noExplicitAny and noNonNullAssertion as errors in biome.json.' },
  { kind: 'access-check', match: /not signed in|unauthori[sz]ed|authori[sz]ation|permission check|who.?s allowed|ownership|trusts? (an|the) id/i, rule: 'Every route and server action goes through one guard helper (requireUser / requireOwner), and the review greps for handlers that skip it; the skeleton writes a test that calls each without a session.' },
  { kind: 'secrets-in-browser', match: /secret|service.?role|api key|NEXT_PUBLIC_.*(key|secret)/i, rule: 'Modules that read secrets import "server-only", so a browser import fails the build.' },
  { kind: 'row-security', match: /row.?level|\bRLS\b|policy (missing|on)|access\.test\.sql/i, rule: 'done check: every table in the migrations has a line in supabase/tests/access.test.sql.' },
  { kind: 'accessibility', match: /aria|label(led|s)? (missing|for)|focus (order|trap|moves?)|contrast|screen reader|keyboard|alt text/i, rule: 'axe in every browser test (@axe-core/playwright), failing on serious issues.' },
  { kind: 'error-states', match: /error (state|handling|message)|unhandled|empty state|loading state|catch(es)? (nothing|all)|swallow/i, rule: 'The plan review lists each failure and how it shows; each gets a test named [S<n>] or "error:"; the review checks the list against the tests.' },
  { kind: 'weak-tests', match: /test (that )?(can.?t|cannot|doesn.?t|would not|wouldn.?t) fail|tests? internals|weak(ened)? test|snapshot only|no assertion/i, rule: 'A mutation sample on the core in the review (Stryker on the domain files): under 60% killed is a P2.' },
  { kind: 'console-left', match: /console\.(log|debug)|debug output left/i, rule: 'Lint: noConsole as an error, except console.error and console.warn.' },
  { kind: 'dead-code', match: /unused (import|variable|export|file|code)|dead code/i, rule: 'Lint: noUnusedImports and noUnusedVariables as errors.' },
  { kind: 'scope-creep', match: /scope creep|nobody asked|not in the spec|beyond the spec/i, rule: 'Packets list "Not in this ticket"; the review flags any changed file outside the packet\'s files: line.' },
  { kind: 'performance', match: /slow|layout shift|\bCLS\b|\bLCP\b|bundle (size|too)|too heavy|page weight/i, rule: 'Lighthouse CI in the pull request against the spec\'s performance budgets.' },
  { kind: 'cross-tab', match: /(other|second|two|another) (browser )?tabs?|cross.?tab|storage event|stale (copy|state|data)|lost update|overwrit\w* (the )?(other|newer)/i, rule: 'Saved data two tabs or devices can change is written with a version check (update … where version = n), and the skeleton writes a two-tab test that edits in both and expects no lost change.' },
  { kind: 'comments', match: /comments? (heavy|explain\w* a workaround|hide|instead of)|commented.?out|too many comments/i, rule: 'Review: a diff whose comment lines pass 10% is flagged, and a comment that explains a workaround becomes the fix, an ADR or a test name instead.' },
  // From the runner's own checks on tickets.
  { kind: 'tests-edited', match: /changed tests the skeleton wrote/i, rule: 'The skeleton\'s tests were wrong or unclear more than once: the plan review names each test\'s purpose, and the builder replies "needs architect" instead of editing.' },
  { kind: 'ticket-lint', match: /^lint:/m, rule: 'Format and lint on every save already runs: make the failing lint rule part of the ticket brief\'s "Do" line, or fix the rule if it\'s noise.' },
  { kind: 'ticket-types', match: /^types:/m, rule: 'The skeleton fixes the shared types first and the packet lists them; tickets that break types run typecheck before committing.' },
  { kind: 'merge-conflict', match: /conflicts with the build branch/i, rule: 'Packets that conflicted shared files the skeleton didn\'t list: the skeleton lists every file each packet changes (files:), and shared ones make packets serial.' },
];

// Every past and current build folder, and the text each one left.
const builds = existsSync(art) ? readdirSync(art).filter((d) => /^build(-|$)/.test(d)).map((d) => join(art, d)) : [];
const items = [];
for (const b of builds) {
  const ledger = (() => { try { return JSON.parse(read(join(b, 'run.json'))); } catch { return {}; } })();
  for (const t of Object.values(ledger.tickets ?? {})) if (t.feedback) items.push({ from: b, text: t.feedback });
  for (const e of ledger.log ?? []) for (const p of e.problems ?? []) items.push({ from: b, text: p });
  const reviews = existsSync(b) ? readdirSync(b).filter((f) => /^review(-\d+)?\.md$/.test(f)) : [];
  for (const f of reviews) for (const l of read(join(b, f)).split(/\r?\n/)) if (/\[P[123]\]/.test(l)) items.push({ from: b, text: l });
  // The mutation sample's survivors: each is a weak test the review may not have named.
  for (const m of ledger.mutation?.survivors ?? []) items.push({ from: b, text: `weak test: no test failed when ${m.file}:${m.line} changed ${m.from} to ${m.to}` });
  // What the founder said on the pull request (Pocock's retro: human review is the best signal). Skipped offline.
  if (ledger.pr && !args.offline) {
    const said = spawnSync(`gh pr view ${JSON.stringify(ledger.pr)} --json comments,reviews -q "[.comments[].body, .reviews[].body] | .[]"`, { cwd: dir, shell: true, encoding: 'utf8', timeout: 30_000 });
    for (const l of (said.status === 0 ? said.stdout : '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)) items.push({ from: b, text: l, founder: true });
  }
}
// verify's findings (filed as issues), from each dated folder.
for (const d of existsSync(art) ? readdirSync(art).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)) : []) {
  try { for (const f of JSON.parse(read(join(art, d, 'findings.json')))) items.push({ from: d, text: `${f.title} ${f.body ?? ''}` }); } catch {}
}

const engineering = join(dir, 'docs', 'engineering.md');
const learned = read(engineering).split(/^## Learned rules/m)[1] ?? '';

if (args.accept) {
  const k = KINDS.find((x) => x.kind === args.accept);
  if (!k) { console.error(`Unknown kind ${args.accept}. Kinds: ${KINDS.map((x) => x.kind).join(', ')}`); process.exit(1); }
  let text = read(engineering);
  if (!/^## Learned rules/m.test(text)) text = `${text.trimEnd()}\n\n## Learned rules\n\nRules added because the same mistake happened twice (learn.mjs). Each is enforced where the line says.\n`;
  if (!text.includes(`(${k.kind})`)) text = `${text.trimEnd()}\n- ${k.rule} (${k.kind}, ${new Date().toISOString().slice(0, 10)})\n`;
  writeFileSync(engineering, text, 'utf8');
  // The builder who makes the rule real ends with the ratchet, so code that already breaks it doesn't fail the build:
  // today's count becomes the baseline, and it may only go down.
  const ratchet = existsSync(join(dir, '.biome', 'ratchet.mjs'));
  console.log(JSON.stringify({ accepted: k.kind, rule: k.rule, file: 'docs/engineering.md',
    task: `Make this rule real, the way it says (a lint rule goes in .biome/ as a GritQL file whose message starts "${k.kind}: ", and in biome.json's plugins): ${k.rule}${ratchet ? ' Then run node .biome/ratchet.mjs --init, so existing code that breaks it is counted, not failed.' : ''} Commit.` }));
  process.exit(0);
}

const proposals = KINDS.map((k) => {
  const hits = items.filter((i) => k.match.test(i.text));
  return { kind: k.kind, seen: hits.length + hits.filter((h) => h.founder).length, founder: hits.some((h) => h.founder), builds: new Set(hits.map((h) => h.from)).size, examples: hits.slice(0, 2).map((h) => h.text.split(/\r?\n/)[0].slice(0, 140)), rule: k.rule };
}).filter((p) => p.seen >= 2 && !learned.includes(`(${p.kind}`)).sort((a, b) => b.seen - a.seen);
console.log(JSON.stringify({ builds: builds.length, looked_at: items.length, proposals, accept: proposals.length ? 'node learn.mjs --accept <kind> --dir . (then make the rule real: the lint rule, check or test it names)' : '' }, null, 1));
