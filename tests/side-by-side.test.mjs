// A founder with two products open at once: each keeps its own addresses, checks and programs.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { test } from 'node:test';
import { gitRepo, json, plugin, sandbox } from './helpers.mjs';

const template = join(plugin, 'templates', 'product');
// The lines of `supabase init`'s own config that name an address.
const SUPABASE = (id) => `project_id = "${id}"\n\n[api]\nenabled = true\nport = 54321\n\n[db]\nport = 54322\nshadow_port = 54320\n\n[db.pooler]\nport = 54329\n\n[studio]\nport = 54323\n\n[local_smtp]\nport = 54324\n# smtp_port = 54325\n\n[auth]\nsite_url = "http://127.0.0.1:3000"\nadditional_redirect_urls = ["https://127.0.0.1:3000"]\n\n[auth.email.smtp]\n# port = 587\n\n[edge_runtime]\ninspector_port = 8083\n\n[analytics]\nport = 54327\n`;
// And since 2026, as config.jsonc: what every product with a database has now. The first fix read only the old one.
const SUPABASE_NOW = (id) => `// For detailed configuration reference documentation, visit:\n{\n\t"project_id": "${id}",\n\t"api": {\n\t\t"enabled": true,\n\t\t// Port to use for the API URL.\n\t\t"port": 54321,\n\t\t"max_rows": 1000\n\t},\n\t"db": {\n\t\t"port": 54322,\n\t\t"shadow_port": 54320,\n\t\t"pooler": {\n\t\t\t"port": 54329\n\t\t}\n\t},\n\t"studio": {\n\t\t"port": 54323,\n\t\t"api_url": "http://127.0.0.1"\n\t},\n\t"local_smtp": {\n\t\t"port": 54324\n\t\t// "smtp_port": 54325,\n\t},\n\t"auth": {\n\t\t"site_url": "http://127.0.0.1:3000",\n\t\t"additional_redirect_urls": ["https://127.0.0.1:3000"],\n\t\t"email": {\n\t\t\t// "port": 587,\n\t\t}\n\t},\n\t"edge_runtime": {\n\t\t"inspector_port": 8083\n\t},\n\t"analytics": {\n\t\t"port": 54327\n\t}\n}\n`;
const FORMATS = { 'config.toml': SUPABASE, 'config.jsonc': SUPABASE_NOW };
const USES = ['product/services.json', '.env.example', 'packages/shared/src/env.ts', 'packages/shared/src/env.test.ts', 'apps/web/playwright.config.ts', 'README.md'];
/** A product as setup made it before 0.13.1. */
function older(s, name, config = 'config.toml') {
  const files = Object.fromEntries(USES.map((f) => [f, readFileSync(join(template, f), 'utf8')]));
  const dir = gitRepo(join(s.products, name), { ...files, '.gitignore': '.env.local\nnode_modules/\ntest-results/\nplaywright-report/\n', 'apps/web/package.json': '{\n\t"name": "web",\n\t"scripts": {\n\t\t"dev": "next dev",\n\t\t"build": "next build"\n\t}\n}\n', [`supabase/${config}`]: FORMATS[config](name) });
  cpSync(join(dir, '.env.example'), join(dir, '.env.local'));
  return dir;
}
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8' });
const signed = (s) => Object.assign(s.env, { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' });
const freePort = async () => { const x = createServer().listen(0); await once(x, 'listening'); const { port } = x.address(); x.close(); await once(x, 'close'); return port; };
const answers = (port) => fetch(`http://localhost:${port}`).then(() => true, () => false);
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
/** The product's app, open in another terminal, as a dev server runs: node and the full path of a file in the product. */
async function open(dir, port) {
  writeFileSync(join(dir, 'server.cjs'), `require('http').createServer((q, r) => r.end('<h1>${dir.split(/[\\/]/).pop()}</h1>')).listen(${port});\n`);
  const app = spawn(process.execPath, [join(dir, 'server.cjs')], { cwd: dir, stdio: 'ignore' });
  for (let i = 0; i < 100 && !(await answers(port)); i++) await new Promise((r) => setTimeout(r, 100));
  return app;
}

for (const config of Object.keys(FORMATS)) test(`two older products with the same addresses: picking one up gives it its own, everywhere it names them, once (${config})`, () => {
  const s = sandbox(); signed(s);
  const first = older(s, 'shift-meals', config); const second = older(s, 'party-planner', config);
  const db = `supabase/${config}`;
  const catchUp = (dir) => { const r = s.run('catch-up.mjs', ['--dir', dir]); assert.equal(r.status, 0, r.stderr); return json(r); };
  assert.match(catchUp(second).fixed.join(), /its own addresses/);
  const at = (f) => readFileSync(join(second, f), 'utf8');
  assert.equal(JSON.parse(at('product/services.json')).commands.url, 'http://localhost:3001');
  assert.equal(JSON.parse(at('apps/web/package.json')).scripts.dev, 'next dev -p 3001');
  assert.match(at('.env.local'), /^APP_URL=http:\/\/localhost:3001$/m);
  assert.match(at('.env.local'), /^NEXT_PUBLIC_SUPABASE_URL=http:\/\/127\.0\.0\.1:54331$/m, 'the app still finds its database');
  assert.match(at(db), /site_url"?\s*[=:] "http:\/\/127\.0\.0\.1:3001"/, 'sign-in still comes back to the app');
  assert.match(at(db), /(# port = |\/\/ "port": )587/, 'a mail server\'s port is not ours');
  for (const f of [...USES, '.env.local', db]) assert.doesNotMatch(at(f), /\b(3000|3100|5432\d|8083)\b/, f);
  const ports = [...at(db).matchAll(/^\s*"?\w*port"?\s*[=:]\s*(\d+)/gm)].map((m) => m[1]);
  assert.equal(new Set(ports).size, 8, 'no two parts of its database share one');
  assert.equal(git(second, 'status', '--porcelain'), '', 'committed, without the private settings file');
  assert.deepEqual(catchUp(second).fixed, []);
  assert.deepEqual(catchUp(first).fixed, [], 'the first one keeps the usual addresses');
  assert.equal(git(first, 'status', '--porcelain'), '');
});

test('checking a product while another one\'s app is open at its address: it says so, and never passes on the other app', async () => {
  const s = sandbox(); const port = await freePort();
  const services = JSON.stringify({ commands: { dev: 'node server.cjs', url: `http://localhost:${port}` } });
  const other = gitRepo(join(s.products, 'invoice'), { 'product/services.json': services });
  const mine = gitRepo(join(s.products, 'shift-meals'), { 'product/services.json': services });
  const app = await open(other, port);
  try {
    const r = json(s.run('app-check.mjs', ['--dir', mine, '--routes', '/']));
    assert.equal(r.status, 'BLOCKED', JSON.stringify(r));
    assert.match(r.why, /another project's app is open[\s\S]*invoice/i);
    const scan = json(s.run('verify.mjs', ['--dir', mine, '--only', 'zap']));
    assert.match(JSON.stringify(scan.notRun), /another project's app|Docker/i);
    // The product whose app it is: used as it is, as before.
    const own = json(s.run('app-check.mjs', ['--dir', other, '--routes', '/']));
    assert.doesNotMatch(own.why ?? '', /another project/i, JSON.stringify(own));
    assert.equal(own.pages?.[0]?.status, 200, JSON.stringify(own));
  } finally { app.kill(); }
});

test('pausing "invoice" stops its own app and leaves "invoice-pro" open', async () => {
  const s = sandbox(); const [p1, p2] = [await freePort(), await freePort()];
  const a = gitRepo(join(s.products, 'invoice'), { 'product/services.json': '{"services":[]}' });
  const b = gitRepo(join(s.products, 'invoice-pro'), { 'product/services.json': '{"services":[]}' });
  const appA = await open(a, p1); const appB = await open(b, p2);
  // Some other program, with symbols in its command: on Windows they broke the list of programs, and pausing stopped half-way.
  const other = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)', 'draft \u2192 final \u2190'], { stdio: 'ignore' });
  try {
    const gone = once(appA, 'exit', { signal: AbortSignal.timeout(60_000) }); // a pause that missed it fails here; it hung on a Mac
    gone.catch(() => {});
    const r = s.run('session.mjs', ['down', '--dir', a]);
    assert.equal(r.status, 0, r.stderr);
    await gone;
    assert.ok(alive(appB.pid) && await answers(p2), `invoice-pro still answers: ${r.stdout}`);
  } finally { appA.kill(); appB.kill(); other.kill(); }
});

for (const config of Object.keys(FORMATS)) test(`starting a database while another product's is at the same address: it says which address and what to do (${config})`, async () => {
  const s = sandbox(); const taken = createServer().listen(0, '127.0.0.1'); await once(taken, 'listening');
  const { port } = taken.address();
  const dir = gitRepo(join(s.products, 'shift-meals'), { 'product/services.json': '{"services":[{"id":"supabase","use":"supabase"}]}', [`supabase/${config}`]: FORMATS[config]('shift-meals').replace('54321', String(port)) });
  // A Docker whose engine is on, and a Supabase that isn't started for this product.
  const bin = join(s.root, 'bin');
  const stand = (name, code) => { writeFileSync(join(bin, `${name}.mjs`), code); writeFileSync(join(bin, `${name}.cmd`), `@node "${join(bin, `${name}.mjs`)}" %*\r\n`); writeFileSync(join(bin, name), `#!/bin/sh\nexec node "${join(bin, `${name}.mjs`)}" "$@"\n`, { mode: 0o755 }); };
  stand('docker', 'process.exit(0);'); stand('pnpm', `import { writeFileSync } from 'node:fs'; if (process.argv.includes('start')) writeFileSync(${JSON.stringify(join(s.root, 'started'))}, ''); process.exit(process.argv.includes('status') ? 1 : 0);`);
  const child = spawn(process.execPath, [join(plugin, 'scripts', 'session.mjs'), 'up', '--dir', dir], { env: s.env });
  let said = ''; child.stdout.on('data', (d) => { said += d; }); child.stderr.on('data', (d) => { said += d; });
  const [code] = await once(child, 'close'); taken.close();
  assert.notEqual(code, 0);
  assert.match(said, new RegExp(`another product's database is open at the same address \\(${port}\\)`));
  assert.ok(!existsSync(join(s.root, 'started')), 'not started on top of the other one');
});
