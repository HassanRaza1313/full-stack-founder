#!/usr/bin/env node
// Sales bookkeeping, so no agent has to do it: imports leads from any CSV, removes duplicates, scores each against the
// product's ICP rubric, tracks each one (found → contacted → replied → demo → won or lost), lists the follow-ups due and
// caps new contacts a day. It never sends anything. The pipeline file holds names, so it lives in the media folder.
//
// Usage: node pipeline.mjs <command> --file <media>/<Name>/Sales/pipeline.csv [--rubric <repo>/product/sales/icp/rubric.md]
//   import <leads.csv>             add new leads (duplicates and disqualified ones are counted, not added)
//   score                          rescore every lead against the rubric
//   move <id> <status> [--note "…"] [--next YYYY-MM-DD]
//   due [--date YYYY-MM-DD]        today's sends: follow-ups due, then new leads up to the daily cap
//   stats                          counts by stage and the reply rate, with no names (safe for the repo)
//   rows                           every lead as rows for the founder's own "Leads" Google Sheet (the Sheets connector
//                                  writes them); the CSV stays the record, the Sheet is the view
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fail, parseArgs } from './lib.mjs';

const args = parseArgs();
const [cmd, ...rest] = args._;
if (!['import', 'score', 'move', 'due', 'stats', 'rows'].includes(cmd) || !args.file) fail('Usage: node pipeline.mjs import|score|move|due|stats|rows --file <pipeline.csv> [--rubric <rubric.md>]');

const STAGES = ['found', 'contacted', 'replied', 'demo', 'won', 'lost'];
const COLS = ['id', 'name', 'company', 'email', 'url', 'source', 'signals', 'score', 'tier', 'why', 'status', 'first_touch', 'last_touch', 'next_date', 'notes'];
const today = args.date ?? new Date().toLocaleDateString('en-CA');
const addDays = (d, n) => { const t = new Date(`${d}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

// RFC 4180 CSV: quoted fields, doubled quotes, commas and newlines inside quotes.
function parseCsv(text) {
  const rows = []; let row = []; let f = ''; let q = false;
  const t = text.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head = [], ...body] = rows.filter((r) => r.some((x) => x.trim()));
  const keys = head.map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}
const cell = (v) => (/[",\r\n]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''));
const toCsv = (rows) => `${COLS.join(',')}\n${rows.map((r) => COLS.map((c) => cell(r[c])).join(',')).join('\n')}${rows.length ? '\n' : ''}`;

// Any export's column names map onto ours: "Full name", "Organisation", "LinkedIn", "Profile URL", "Website"…
const pick = (r, ...names) => names.map((n) => r[n]).find((v) => v) ?? '';
const normalise = (r) => ({
  name: pick(r, 'name', 'full_name', 'contact', 'person') || [r.first_name, r.last_name].filter(Boolean).join(' '),
  company: pick(r, 'company', 'organisation', 'organization', 'account', 'business'),
  email: pick(r, 'email', 'email_address', 'work_email').toLowerCase(),
  url: pick(r, 'url', 'linkedin', 'linkedin_url', 'profile_url', 'website', 'link', 'post_url'),
  source: pick(r, 'source', 'found_on', 'where'),
  signals: pick(r, 'signals', 'notes', 'evidence', 'why', 'description', 'title', 'headline', 'post'),
  notes: '',
});
const key = (l) => (l.email ? `e:${l.email}` : l.url ? `u:${l.url.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '')}` : `n:${(l.name + '|' + l.company).toLowerCase().replace(/\s+/g, ' ')}`);

// The rubric: the JSON block in rubric.md (written by an agent from the ICP, approved by the founder).
function loadRubric() {
  const defaults = { signals: [], disqualify: [], tiers: { hot: 6, warm: 3 }, cadence: [3, 8], dailyCap: 20 };
  if (!args.rubric) return defaults;
  if (!existsSync(args.rubric)) fail(`No rubric at ${args.rubric}. Write the ICP rubric first.`);
  const block = readFileSync(args.rubric, 'utf8').match(/```json\s*([\s\S]*?)```/)?.[1];
  if (!block) fail(`${args.rubric} has no \`\`\`json block with the scoring rules.`);
  try { return { ...defaults, ...JSON.parse(block) }; } catch (e) { fail(`The rubric's JSON doesn't parse: ${e.message}`); }
}
const rubric = loadRubric();
const test = (rule, l) => {
  const hay = (rule.field && rule.field !== 'any' ? String(l[rule.field] ?? '') : [l.name, l.company, l.email, l.url, l.source, l.signals].join(' ')).toLowerCase();
  const words = Array.isArray(rule.match) ? rule.match : [rule.match];
  return words.some((w) => (String(w).startsWith('/') ? new RegExp(String(w).slice(1, String(w).lastIndexOf('/')), 'i').test(hay) : hay.includes(String(w).toLowerCase())));
};
function score(l) {
  const out = rubric.disqualify.find((r) => test(r, l));
  if (out) return { ...l, score: 0, tier: 'skip', why: `disqualified: ${out.why ?? out.match}` };
  const hits = rubric.signals.filter((r) => test(r, l));
  const s = hits.reduce((n, r) => n + Number(r.points ?? 1), 0);
  const tier = s >= rubric.tiers.hot ? 'hot' : s >= rubric.tiers.warm ? 'warm' : 'cold';
  return { ...l, score: s, tier, why: hits.map((r) => r.why ?? r.match).join('; ') };
}

const file = args.file;
const leads = existsSync(file) ? parseCsv(readFileSync(file, 'utf8')) : [];
const save = () => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, toCsv(leads)); };
const print = (o) => console.log(JSON.stringify(o, null, 1));

if (cmd === 'import') {
  const src = rest[0];
  if (!src || !existsSync(src)) fail(`No leads file at ${src ?? '(none given)'}.`);
  const seen = new Set(leads.map(key));
  let next = leads.reduce((n, l) => Math.max(n, Number(l.id) || 0), 0) + 1;
  const counts = { added: 0, duplicates: 0, disqualified: 0, empty: 0, hot: 0, warm: 0, cold: 0 };
  for (const raw of parseCsv(readFileSync(src, 'utf8'))) {
    const l = normalise(raw);
    if (!l.name && !l.company && !l.email && !l.url) { counts.empty++; continue; }
    const k = key(l);
    if (seen.has(k)) { counts.duplicates++; continue; }
    seen.add(k);
    const s = score(l);
    if (s.tier === 'skip') { counts.disqualified++; continue; }
    counts[s.tier]++; counts.added++;
    leads.push({ ...s, id: next++, status: 'found' });
  }
  save();
  print({ file, ...counts, total: leads.length });
} else if (cmd === 'score') {
  for (let i = 0; i < leads.length; i++) if (['found', 'contacted'].includes(leads[i].status)) leads[i] = score(leads[i]);
  save();
  print({ file, rescored: leads.length, byTier: Object.fromEntries(['hot', 'warm', 'cold', 'skip'].map((t) => [t, leads.filter((l) => l.tier === t).length])) });
} else if (cmd === 'move') {
  const [id, status] = rest.map(String);
  if (!STAGES.includes(status)) fail(`Status is one of: ${STAGES.join(', ')}.`);
  const l = leads.find((x) => String(x.id) === id);
  if (!l) fail(`No lead ${id} in ${file}.`);
  l.status = status;
  if (status === 'contacted' && !l.first_touch) l.first_touch = today;
  if (['contacted', 'replied', 'demo'].includes(status)) l.last_touch = today;
  // After a first message, follow-ups come at the rubric's rhythm (day 3, then day 8); a reply or a demo sets its own date.
  const touches = l.first_touch ? Math.round((new Date(today) - new Date(l.first_touch)) / 864e5) : 0;
  const nextGap = rubric.cadence.find((d) => d > touches);
  // Past the last follow-up, nothing more is due until they reply.
  l.next_date = args.next ?? (status === 'contacted' ? (nextGap !== undefined ? addDays(l.first_touch, nextGap) : '') : ['won', 'lost'].includes(status) ? '' : l.next_date);
  if (args.note) l.notes = [l.notes, `${today}: ${args.note}`].filter(Boolean).join(' | ');
  save();
  print({ id: l.id, name: l.name, status: l.status, next_date: l.next_date || null });
} else if (cmd === 'due') {
  const followUps = leads.filter((l) => ['contacted', 'replied', 'demo'].includes(l.status) && l.next_date && l.next_date <= today)
    .map((l) => ({ id: l.id, name: l.name, company: l.company, status: l.status, due: l.next_date, last_touch: l.last_touch }));
  const cap = Number(rubric.dailyCap);
  const contactedToday = leads.filter((l) => l.first_touch === today).length;
  const room = Math.max(0, cap - contactedToday);
  const rank = { hot: 0, warm: 1, cold: 2 };
  const fresh = leads.filter((l) => l.status === 'found' && l.tier !== 'skip')
    .sort((a, b) => rank[a.tier] - rank[b.tier] || Number(b.score) - Number(a.score)).slice(0, room)
    .map((l) => ({ id: l.id, name: l.name, company: l.company, tier: l.tier, why: l.why }));
  print({ date: today, followUps, newToday: fresh, cap, alreadyContactedToday: contactedToday, note: 'Drafts only: the founder sends every message.' });
} else if (cmd === 'rows') {
  // The Sheet's columns, in the order a founder scans them: status and next step first.
  const cols = ['status', 'next_date', 'tier', 'score', 'name', 'company', 'email', 'url', 'why', 'last_touch', 'notes', 'id'];
  const order = Object.fromEntries(STAGES.map((s, i) => [s, i]));
  const rows = [...leads].sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || String(a.next_date).localeCompare(String(b.next_date)))
    .map((l) => cols.map((c) => String(l[c] ?? '')));
  print({ range: `Leads!A1:${String.fromCharCode(64 + cols.length)}${rows.length + 1}`, values: [cols, ...rows], note: 'Write to the founder\'s own Sheet in their Drive, never a shared or public one.' });
} else {
  const by = Object.fromEntries(STAGES.map((s) => [s, leads.filter((l) => l.status === s).length]));
  const reached = leads.filter((l) => l.first_touch).length;
  const replied = leads.filter((l) => ['replied', 'demo', 'won'].includes(l.status) || (l.status === 'lost' && /repl/i.test(l.notes))).length;
  print({ date: today, total: leads.length, byStage: by, byTier: Object.fromEntries(['hot', 'warm', 'cold'].map((t) => [t, leads.filter((l) => l.tier === t).length])), replyRate: reached ? Math.round((replied / reached) * 100) / 100 : null });
}
