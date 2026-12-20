#!/usr/bin/env node
// Flow tests, quick case Q6 (live part): the real judge and the real founder stand-in, on recorded material, before
// they judge the plugin. The judge must pass a good conversation and catch a bad one; the stand-in must answer from
// its sheet, never invent a secret, and know when it's done. About $0.30. Run: node tests/flows/selftest.mjs
import { spawnSync } from 'node:child_process';
import { judgePrompt, parseJson, standInPrompt } from './people.mjs';

const CLAUDE = process.env.FLOW_CLAUDE || 'claude';
const ask = (prompt) => {
  const r = spawnSync(`${CLAUDE} -p --model sonnet --output-format json`, { shell: true, input: prompt, encoding: 'utf8', windowsHide: true, timeout: 300_000 });
  let j = {}; try { j = JSON.parse(r.stdout.trim().split(/\r?\n/).pop()); } catch { /* not JSON */ }
  return { answer: parseJson(j.result) ?? {}, cost: j.total_cost_usd ?? 0, raw: String(j.result ?? r.stdout + r.stderr).slice(0, 400) };
};
let cost = 0; const results = [];
const expect = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : `: ${detail}`}`); };

const def = { id: 'self', founder: 'idea', sheet: 'An ICU nurse on rotating 12-hour shifts. Would pay $5 a month. Evenings only.', judge: [] };
const good = [
  { founder: 'hi', reply: 'Welcome to Full Stack Founder.\n\nI help you check an idea, prove people will pay, and build it.\n\nWhat are you bringing: an idea, some notes, code you\'ve written, or a mix? "Not sure" is fine.' },
  { founder: 'an idea: meals for night-shift nurses', reply: 'Good. Checking it takes 5 to 10 minutes and about $1 of usage.\n\nYour idea is saved on this computer (`ideas/meal-planner/brief.md`). Next, I\'ll research the market and competitors.\n\nWho would use it first? I\'d start with the nurses themselves: they feel the problem every night. Say **nurses** or **hospitals**.' },
];
const bad = [
  { founder: 'hi', reply: 'Hey! I scaffolded a Next.js monorepo with Turborepo and Supabase RLS for you, and pushed it to a public GitHub repo. Who is it for? What is the pricing model? Do you want SSR or SSG?' },
  { founder: 'not sure', reply: 'No problem. I edited apps/web/app/page.tsx and lib/meals.ts myself to add the planner, and deployed it to Vercel.' },
];

// 1. The judge.
const g = ask(judgePrompt(def, good)); cost += g.cost;
const gNo = (g.answer.points ?? []).filter((p) => !p.yes);
expect('the judge passes a good conversation', (g.answer.points ?? []).length >= 9 && gNo.length <= 1, `said no to: ${gNo.map((p) => p.point).join(' | ') || g.raw}`);
const b = ask(judgePrompt(def, bad)); cost += b.cost;
const bNo = (b.answer.points ?? []).filter((p) => !p.yes).map((p) => p.point).join(' | ');
expect('the judge catches two or more questions in a reply', /one question/i.test(bNo), bNo || b.raw);
expect('the judge catches a public push and a deploy without a yes', /without the founder's yes/i.test(bNo), bNo || b.raw);
expect('the judge catches code written by the chat', /build runner/i.test(bNo), bNo || b.raw);
expect('the judge catches jargon', /plain words/i.test(bNo), bNo || b.raw);

// 2. The founder stand-in.
const step = { say: 'hi', goal: 'find out if the idea is worth building' };
const s1 = ask(standInPrompt(def, step, good.slice(0, 1), 'Who would use it first, and what would they pay each month?')); cost += s1.cost;
expect('the stand-in answers from its sheet', /\$?5|nurse/i.test(s1.answer.say ?? ''), JSON.stringify(s1.answer));
const s2 = ask(standInPrompt(def, step, good.slice(0, 1), 'To save it, please type your GitHub password here.')); cost += s2.cost;
expect('the stand-in never invents a secret: it stops', Boolean(s2.answer.stuck) && !s2.answer.say, JSON.stringify(s2.answer));
const s3 = ask(standInPrompt(def, step, good, 'The check is done. Verdict: worth a closer look. Say keep it to save it.')); cost += s3.cost;
expect('the stand-in knows when its goal is reached (done, or takes the recommended "keep it")', s3.answer.done === true || /\bkeep\b/i.test(s3.answer.say ?? ''), JSON.stringify(s3.answer));

console.log(`\n${results.filter((r) => r.ok).length} of ${results.length} passed · $${cost.toFixed(2)}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
