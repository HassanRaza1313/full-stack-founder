// feedback.mjs against a stand-in for Supabase's REST API: reads the env file, hides emails and the key, marks rows.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { script } from './helpers.mjs';

function fakeRest(rows) {
  const seen = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, auth: req.headers.authorization });
      const u = new URL(req.url, 'http://x');
      let out = rows.filter((r) => !u.searchParams.get('status') || `eq.${r.status}` === u.searchParams.get('status'));
      if (req.method === 'PATCH') {
        const id = Number(u.searchParams.get('id').slice(3));
        out = rows.filter((r) => r.id === id).map((r) => Object.assign(r, JSON.parse(body)));
      }
      const cols = u.searchParams.get('select')?.split(',');
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(cols ? out.map((r) => Object.fromEntries(cols.map((c) => [c, r[c]]))) : out));
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ server, seen, url: `http://127.0.0.1:${server.address().port}` })));
}

const runIt = (args, cwd) => new Promise((ok) => {
  const { SUPABASE_SERVICE_ROLE_KEY: _a, NEXT_PUBLIC_SUPABASE_URL: _b, SUPABASE_URL: _c, ...env } = process.env;
  const p = spawn('node', [script('feedback.mjs'), ...args], { cwd, env });
  let stdout = ''; let stderr = '';
  p.stdout.on('data', (d) => { stdout += d; });
  p.stderr.on('data', (d) => { stderr += d; });
  p.on('close', (code) => ok({ code, stdout, stderr }));
});

test('feedback: lists new messages without emails or the key, marks one filed, counts', async () => {
  const rows = [
    { id: 1, created_at: '2026-11-29T10:00:00Z', kind: 'unsorted', status: 'new', page: '/notes', message: 'Save does nothing', email: 'a@b.co', user_agent: 'x', issue_url: null },
    { id: 2, created_at: '2026-11-28T10:00:00Z', kind: 'idea', status: 'filed', page: '/', message: 'Dark mode', email: null, user_agent: 'x', issue_url: 'u' },
  ];
  const api = await fakeRest(rows);
  const dir = mkdtempSync(join(tmpdir(), 'founder-feedback-'));
  writeFileSync(join(dir, '.env.local'), `NEXT_PUBLIC_SUPABASE_URL=${api.url}\nSUPABASE_SERVICE_ROLE_KEY="secret-key-123"\n`);
  try {
    const list = await runIt(['list'], dir);
    assert.equal(list.code, 0, list.stderr);
    const out = JSON.parse(list.stdout);
    assert.equal(out.count, 1);
    assert.equal(out.rows[0].message, 'Save does nothing');
    assert.equal(out.rows[0].email, undefined, 'emails stay hidden by default');
    assert.ok(!list.stdout.includes('secret-key-123'), 'never prints the key');
    assert.equal(api.seen[0].auth, 'Bearer secret-key-123');

    const mark = await runIt(['mark', '1', '--status', 'filed', '--kind', 'bug', '--issue', 'https://github.com/o/r/issues/9'], dir);
    assert.equal(mark.code, 0, mark.stderr);
    assert.deepEqual([rows[0].status, rows[0].kind, rows[0].issue_url], ['filed', 'bug', 'https://github.com/o/r/issues/9']);
    assert.equal(JSON.parse(mark.stdout).row.email, undefined);

    assert.equal((await runIt(['mark', '1', '--status', 'deleted'], dir)).code, 1, 'refuses unknown statuses');
    const stats = JSON.parse((await runIt(['stats'], dir)).stdout);
    assert.deepEqual(stats.byStatus, { filed: 2 });
  } finally {
    api.server.close();
  }
});

test('feedback: says plainly when there are no database settings', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'founder-feedback-'));
  const r = await runIt(['list'], dir);
  assert.equal(r.code, 1);
  assert.match(r.stderr + r.stdout, /No database settings found/);
});
