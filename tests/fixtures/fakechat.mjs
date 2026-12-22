// A stand-in for `claude -p`, for the flow harness's own tests. It plays three roles by what the prompt asks:
// the founder stand-in ([FOUNDER STAND-IN]), the judge ([JUDGE]), or the plugin's chat (anything else). The chat's
// replies come from a script (FAKECHAT_SCRIPT, a JSON list), one per call, counted in FAKECHAT_STATE. A script entry
// can be { limit: true } (a usage-limit message, exit 1), { hang: true } (never answers: a power cut stand-in), { mkdir } (also makes that folder in FLOW_WATCH) or
// { reply: "..." }. Every call is logged (FAKECHAT_LOG), so tests can see what ran twice.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const a = process.argv.slice(2);
if (a[0] === '--version') { console.log('2.9.0 (fake)'); process.exit(0); }
// The prompt comes on stdin (as the flow runner sends it: multi-line text doesn't survive Windows argument quoting).
const prompt = readFileSync(0, 'utf8');
const resume = a.includes('--resume') ? a[a.indexOf('--resume') + 1] : '';
const log = (line) => process.env.FAKECHAT_LOG && appendFileSync(process.env.FAKECHAT_LOG, `${line}\n`);
const out = (result, session = 'fake-session') => { console.log(JSON.stringify({ result, session_id: session, total_cost_usd: 0.01, is_error: false })); process.exit(0); };

if (prompt.includes('[FOUNDER STAND-IN]')) {
  log('standin');
  const latest = (prompt.split('LATEST REPLY:')[1] ?? '').split('Answer with JSON')[0];
  const done = /all set|built|done\b/i.test(latest);
  out(JSON.stringify(done ? { done: true } : { say: 'not sure' }));
}
if (prompt.includes('[JUDGE]')) {
  log('judge');
  const points = [...prompt.matchAll(/^- POINT: (.+)$/gm)].map((m) => ({ point: m[1], yes: true, quote: 'quoted line' }));
  out(JSON.stringify({ points }));
}
const state = process.env.FAKECHAT_STATE;
const n = state && existsSync(state) ? Number(readFileSync(state, 'utf8')) : 0;
if (state) writeFileSync(state, String(n + 1));
const step = JSON.parse(readFileSync(process.env.FAKECHAT_SCRIPT, 'utf8'))[n] ?? { reply: 'All set.' };
log(`chat ${n} ${resume ? `resume=${resume}` : 'new'} :: ${prompt.slice(0, 40)}`);
if (step.crash) process.exit(1);
if (step.limit) { console.log('Claude usage limit reached. Your limit will reset at 5pm.'); process.exit(1); }
if (step.mkdir) mkdirSync(`${process.env.FLOW_WATCH}/${step.mkdir}`);
if (step.hang) setInterval(() => {}, 1000);
else out(step.reply, step.session ?? 'fake-session');
