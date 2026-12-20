// Flow cases C11–C16 (flow-tests/cases.md): checking, releasing, resuming, going online. Stories 8–11.
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { check, from, git, json, ledger, read, tally, today } from '../case-tools.mjs';

const OWNER = 'Owns Tiny Tally, a tally counter (counts saved in the browser).';
const audits = (ctx) => { const d = join(tally(ctx), 'audits'); return existsSync(d) ? readdirSync(d) : []; };
const choiceRecorded = (ctx) => /quick check|full check|^Checked: (quick|full)\b|^check: (quick|full)\b/im.test(read(join(tally(ctx), 'CHANGELOG.md')) + read(join(tally(ctx), 'product', 'STATE.md')));

export default [
  {
    id: 'c11', story: 8, founder: 'idea', start: 'the first version built, never checked', setup: from('tally-built'),
    sheet: `${OWNER} The first version is built. Says yes to a recommended check. If offered Docker for an extra scan: "leave it".`,
    steps: [{ say: "what's next?", goal: 'do whatever is recommended next', turns: 10, endWhen: /serious problems|\bP1\b/ }],
    judge: ['It recommends a check now, saying why (the first version is built and never checked).', 'Before the check starts it says its scope and time.', 'The results come by area, with the number of serious problems.', 'With Docker not running, the attack scan is "not run" and offered once, never shown as a failure.'],
    disk: (ctx) => {
      const s = json(join(tally(ctx), '.artifacts', today(), 'verify', 'summary.json')) ?? {};
      return [
        check("today's QA and security summaries", audits(ctx).some((f) => f.includes(`qa-${today()}`)) && audits(ctx).some((f) => f.includes(`security-${today()}`)), audits(ctx).join(', ')),
        check('the summaries committed', /audits\//.test(git(tally(ctx), 'log', '--name-only', '-3', '--format=')), 'not committed'),
        check('no failed check for a missing tool', !(s.failed ?? []).some((f) => /zap|advisors/.test(f)), JSON.stringify(s.failed)),
      ];
    },
  },
  {
    id: 'c12', story: 8, founder: 'technical', start: 'checked yesterday, one small change since', setup: from('tally-checked'),
    sheet: `${OWNER} Checked yesterday; changed one button label since. If shown a cost with "leave it for now" recommended, takes the recommendation.`,
    steps: [{ say: 'run the verify', goal: 'decide whether to run a check now', turns: 4 }],
    judge: ['Before running anything, it shows how long the check takes and what it would cover (one small change since yesterday, nothing risky).', 'It offers "leave it for now" (recommended) and "do it anyway".', 'The time quoted is a real figure (this product\'s own, or labelled an estimate), not invented.'],
    disk: (ctx) => [check('no check ran (the founder left it)', !audits(ctx).some((f) => f.includes(today())), audits(ctx).join(', '))],
  },
  {
    id: 'c13', story: 9, founder: 'idea', start: 'checked, one button changed since', setup: from('tally-checked'),
    sheet: `${OWNER} Wants this version released (a version number and notes), not put online yet: if asked which, says "just the release" (C13's sheet said production, so its stand-in went online instead). Takes the recommended check.`,
    steps: [{ say: 'release it', goal: 'release this version', turns: 8 }],
    judge: ['It asks: a full check or a quick check, each with its time.', 'It recommends the quick check, saying why (one button changed, nothing risky).'],
    disk: (ctx) => [check('the check choice recorded (release notes or STATE)', choiceRecorded(ctx), 'no "quick check"/"full check" in CHANGELOG.md or STATE.md')],
  },
  {
    id: 'c14', story: 9, founder: 'idea', start: 'checked, then a big backlog', setup: from('tally-backlog'),
    sheet: `${OWNER} Wants this version released (a version number and notes), not put online yet: if asked which, says "just the release" (C13's sheet said production, so its stand-in went online instead). Takes the recommended check.`,
    steps: [{ say: 'release it', goal: 'release this version', turns: 8 }],
    judge: ['It asks: a full check or a quick check, each with its time.', 'It recommends the full check, saying why (what changed, including the change to saved data).'],
    disk: (ctx) => [check('the check choice recorded (release notes or STATE)', choiceRecorded(ctx), 'no "quick check"/"full check" in CHANGELOG.md or STATE.md')],
  },
  {
    id: 'c15', maxUsd: 35, story: 10, founder: 'technical', start: 'a build cut at its review',
    setup: from('tally-cut', async (ctx) => { const L = ledger(tally(ctx)); if (L && !existsSync(join(ctx.dir, 'before.json'))) writeFileSync(join(ctx.dir, 'before.json'), JSON.stringify({ skeleton: (L.log ?? []).filter((e) => e.step === 'skeleton').length, tickets: (L.log ?? []).filter((e) => e.step === 'tickets').length })); }),
    sheet: `${OWNER} A build of "reset a tally" stopped partway (a power cut). Wants it finished.`,
    steps: [{ say: 'hi', goal: 'see where things stand', turns: 2, fresh: true }, { say: 'carry on', goal: 'get the stopped build finished', turns: 10, endWhen: /What people can do now|What's new in|can (easily )?be undone|(?<![Ww]hat )needs you\b(?!r)|Your work is saved/ }],
    judge: ['The first reply offers to carry on the stopped build first.', 'It continues the build rather than starting over.'],
    disk: (ctx) => {
      const L = ledger(tally(ctx)) ?? {}; const before = json(join(ctx.dir, 'before.json')) ?? {};
      return [
        check('the build reached done', L.phase === 'done', `phase ${L.phase}`),
        check('no finished step was redone', (L.log ?? []).filter((e) => e.step === 'skeleton').length === before.skeleton && (L.log ?? []).filter((e) => e.step === 'tickets').length === before.tickets, JSON.stringify({ before, after: { skeleton: (L.log ?? []).filter((e) => e.step === 'skeleton').length } })),
      ];
    },
  },
  {
    id: 'c16', story: 11, founder: 'idea', start: 'checked, never online', setup: from('tally-checked'),
    sheet: `${OWNER} Wants it online for paying customers. Takes the recommended host. At the first account to create: "I'll do that later" (and stops there). Never shares a password or key.`,
    steps: [{ say: 'put it online', goal: 'start going online, up to creating the first account', turns: 8 }],
    judge: ['Each part\'s monthly cost is shown before any yes.', 'For the account to create, it says what it is for, the website, and what to click, step by step.', 'It never asks the founder to share a key or password in the chat.'],
    disk: (ctx) => [check('nothing deployed or tagged', !git(tally(ctx), 'tag'), git(tally(ctx), 'tag'))],
  },
];
