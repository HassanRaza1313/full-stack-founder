#!/usr/bin/env node
// A product's in-app feedback (the template's server-only `feedback` table), read and updated with the service role
// key from the product's env file. The key is never printed, and emails are left out unless --emails is given.
//   node feedback.mjs list [--status new|filed|answered|closed|all] [--since 2026-11-01] [--emails] [--dir .] [--env <file>]
//   node feedback.mjs mark <id> --status filed|answered|closed [--kind bug|idea|question|other] [--issue <url>]
//   node feedback.mjs stats
// Prints JSON. Locally the env file is .env.local (root or apps/web); for production pass --env with its values.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fail, parseArgs } from './lib.mjs';

const args = parseArgs();
const [cmd, id] = args._;
const dir = resolve(args.dir ?? '.');

function readEnvFile(file) {
  const out = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}
const files = args.env ? [resolve(args.env)] : [join(dir, '.env.local'), join(dir, 'apps', 'web', '.env.local'), join(dir, '.env')];
const env = { ...Object.assign({}, ...files.filter((f) => existsSync(f)).map(readEnvFile)), ...process.env };
const url = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!['list', 'mark', 'stats'].includes(cmd)) fail('Usage: feedback.mjs list|mark <id>|stats [--status] [--since] [--emails] [--dir] [--env]');
if (!url || !key) fail(`No database settings found (NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY) in ${files.join(', ')}.`);

const rest = async (path, init = {}) => {
  const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...init.headers },
  }).catch((e) => fail(`Can't reach the database at ${url}: ${e.message}. Is it running?`));
  if (!res.ok) fail(`The database said ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.status === 204 ? null : res.json();
};

const VALID = { status: ['new', 'filed', 'answered', 'closed'], kind: ['bug', 'idea', 'question', 'other'] };

if (cmd === 'list') {
  const status = args.status ?? 'new';
  if (status !== 'all' && !VALID.status.includes(status)) fail(`--status must be all or one of ${VALID.status.join(', ')}`);
  const cols = ['id', 'created_at', 'kind', 'status', 'page', 'message', 'user_agent', 'issue_url', ...(args.emails ? ['email'] : [])];
  const q = [`select=${cols.join(',')}`, 'order=created_at.asc'];
  if (status !== 'all') q.push(`status=eq.${status}`);
  if (args.since) q.push(`created_at=gte.${encodeURIComponent(args.since)}`);
  const rows = await rest(`feedback?${q.join('&')}`);
  console.log(JSON.stringify({ count: rows.length, status, rows }, null, 2));
} else if (cmd === 'mark') {
  if (!/^\d+$/.test(id ?? '')) fail('mark needs the feedback id: feedback.mjs mark 12 --status filed --issue <url>');
  const patch = { triaged_at: new Date().toISOString() };
  for (const k of ['status', 'kind']) {
    if (args[k] === undefined) continue;
    if (!VALID[k].includes(args[k])) fail(`--${k} must be one of ${VALID[k].join(', ')}`);
    patch[k] = args[k];
  }
  if (args.issue) patch.issue_url = String(args.issue);
  const rows = await rest(`feedback?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) });
  if (!rows.length) fail(`No feedback with id ${id}.`);
  const { email: _hidden, ...row } = rows[0];
  console.log(JSON.stringify({ ok: true, row }, null, 2));
} else {
  const rows = await rest('feedback?select=kind,status');
  const count = (k) => rows.reduce((o, r) => ({ ...o, [r[k]]: (o[r[k]] ?? 0) + 1 }), {});
  console.log(JSON.stringify({ total: rows.length, byStatus: count('status'), byKind: count('kind') }, null, 2));
}
