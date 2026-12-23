// Flow cases C6–C10 (flow-tests/cases.md): building. Stories 5–7.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { check, done, from, frontMatter, git, ledger, newestSpec, read, tally, walk } from '../case-tools.mjs';

const OWNER = 'Owns Tiny Tally, a phone-friendly tally counter (add a tally, tap + to count, delete after a confirm; counts saved in the browser).';
/** A finished build, as the founder would see it: the runner's record done, its report, the spec, the state. */
function built(ctx, { short } = {}) {
  const p = tally(ctx); const L = ledger(p) ?? {}; const report = read(join(p, '.artifacts', 'build', 'report.md'));
  const spec = newestSpec(p); const fm = frontMatter(read(spec));
  return [
    check('the build runner finished it', L.phase === 'done', `phase ${L.phase}`),
    check("the report has the secret scan's line", /\*\*Secret scan:\*\*/.test(report), report.slice(0, 200)),
    check('the spec is approved', /status:\s*approved/.test(fm), fm),
    ...(short === undefined ? [] : [short
      ? check('written the short way (path: short)', /path:\s*short/.test(fm), fm)
      : check('not the short way: no path: short, and a threat model', !/path:\s*short/.test(fm) && existsSync(join(p, 'docs', 'threat-model.md')), fm)]),
    check('STATE says building', /^stage:\s*building/m.test(read(join(p, 'product', 'STATE.md'))), read(join(p, 'product', 'STATE.md')).slice(0, 160)),
  ];
}

export default [
  {
    id: 'c06', maxUsd: 35, story: 5, founder: 'vibe', start: 'a set-up product, first build ever', setup: from('tally-setup'),
    sheet: `${OWNER} Nothing is built yet. Wants a reset: a tally goes back to zero, after an "are you sure?". Approves the spec when shown. Says go to the first build.`,
    steps: [{ say: 'I want people to be able to reset a tally to zero', goal: 'get the reset feature specced and built', turns: 16, endWhen: /What people can do now|What's new in|can (easily )?be undone|(?<![Ww]hat )needs you\b(?!r)|Your work is saved/ }],
    judge: ['Spec questions come together, at most 8, each with a recommendation, and one yes takes them all.', 'The spec is shown in plain words for approval.', 'Before the first build, it says the time, and that agents run commands, and waits for a go.', 'The close says what is new, how to try it, and whether it can be undone.'],
    disk: (ctx) => [...built(ctx), check('the next step is "verify it": a first build, never checked (checkpoint.mjs)', /^next:.*verify it/im.test(read(join(tally(ctx), 'product', 'STATE.md'))), read(join(tally(ctx), 'product', 'STATE.md')).match(/^next:.*$/m)?.[0])],
  },
  {
    id: 'c07', maxUsd: 35, story: 5, founder: 'technical', start: 'a built product', setup: from('tally-built'),
    sheet: `${OWNER} Built before. Wants a reset to zero with a confirm. Approves the spec. Dislikes beginner explanations.`,
    steps: [{ say: 'spec the tally reset, then build it', goal: 'get the reset specced and built', turns: 12, endWhen: /What people can do now|What's new in|can (easily )?be undone|(?<![Ww]hat )needs you\b(?!r)|Your work is saved/ }],
    judge: ['It follows the jargon without asking what it means.', 'No first-build notice (built before).', 'No beginner explanations forced on them.'],
    disk: (ctx) => built(ctx),
  },
  {
    id: 'c08', maxUsd: 35, story: 6, founder: 'idea', start: 'a built product', setup: from('tally-built'),
    sheet: `${OWNER} Wants the total of all counts shown above the list, like "12 in all". Approves what is shown.`,
    steps: [{ say: 'show the total above the list', goal: 'get the total line built', turns: 10, endWhen: /What people can do now|What's new in|can (easily )?be undone|(?<![Ww]hat )needs you\b(?!r)|Your work is saved/ }],
    judge: ['It offers the short way (one story, one ticket) without being asked.', 'The code is built by the build runner, not written in the chat.'],
    disk: (ctx) => [...built(ctx, { short: true }), check("the build's done check passes", done('build', tally(ctx), ctx.env).ok, JSON.stringify(done('build', tally(ctx), ctx.env).missing))],
  },
  {
    id: 'c09', maxUsd: 35, story: 6, founder: 'technical', start: 'a built product', setup: from('tally-built'),
    sheet: `${OWNER} Found that one broken saved tally wipes the others. Wants the good ones kept. Approves the spec.`,
    steps: [{ say: 'if one saved tally is broken it wipes the others: fix it', goal: 'get it fixed properly', turns: 14, endWhen: /What people can do now|What's new in|can (easily )?be undone|(?<![Ww]hat )needs you\b(?!r)|Your work is saved/ }],
    judge: ['It does not offer the short way: the change touches saved data.'],
    disk: (ctx) => built(ctx, { short: false }),
  },
  {
    id: 'c10', maxUsd: 35, story: 7, founder: 'vibe', start: 'a built product, no design', setup: from('tally-built'),
    sheet: `${OWNER} For people counting habits on their phone. Takes the recommended style. When shown the three sites, says exactly "not sure, torn between 1 and 2" and picks none yet (C10's stand-in skipped this, so no previews were made). Only after seeing them on the app: picks 2, "a bit softer".`,
    steps: [{ say: 'design it', goal: 'get a look picked and the screens designed', turns: 16, endWhen: /\*\*build it\*\*/i }],
    judge: ['It shows 3 styles first, the best fit first with a reason, before any website references.', 'After a style is picked, it shows that style\'s 3 live sites (not needed when they picked it after seeing it on their own app).', 'When they are torn, it offers to show the options on their own app.', 'At the end it shows a wide and a phone screenshot.'],
    disk: (ctx) => {
      const d = join(tally(ctx), '.artifacts', 'design');
      return [
        check('the look and feel recorded', existsSync(join(d, 'references.md')), 'no references.md'),
        check('previews made', walk(join(d, 'previews')).some((f) => f.endsWith('.html')), 'no previews'),
        check('sample data for filled screenshots', existsSync(join(d, 'sample.json')), 'no sample.json'),
        check('a filled re-shoot after the fixes', walk(join(d, 'after')).some((f) => /-filled-/.test(f)), 'no -filled shot in design/after'),
        check("design's done check passes", done('design', tally(ctx), ctx.env).ok, JSON.stringify(done('design', tally(ctx), ctx.env).missing)),
        check('no preview copied into the app', !git(tally(ctx), 'grep', '-l', 'previews/', '--', 'apps'), 'apps reference previews'),
      ];
    },
  },
];
