// The front door every stage goes through: its gate runs doctor.mjs for that stage and product, and setup installs or
// guides what's missing. These tests run the doctor as a stage gate does, on products a founder would have.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { script } from './helpers.mjs';

const root = mkdtempSync(join(tmpdir(), 'gate-'));
const env = { ...process.env, FOUNDER_STATE_DIR: join(root, 'state'), STUDIO_DIR: join(root, 'no-workspace') };
function product(name, services) {
  const dir = join(root, name);
  mkdirSync(join(dir, 'product'), { recursive: true });
  writeFileSync(join(dir, 'product', 'services.json'), JSON.stringify({ services }));
  return dir;
}
const docker = (dir, ...extra) => {
  const r = spawnSync('node', [script('doctor.mjs'), '--stage', 'build', '--product', dir, '--json', '--all', ...extra], { encoding: 'utf8', env });
  const out = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  // --all lists everything not ok (missing, or n/a: not needed here); an installed tool isn't listed.
  return out.items.find((i) => i.id === 'docker') ?? { status: 'ok' };
};

test('Docker is asked for only when the product needs it: a browser-only app is never sent to a big install', () => {
  const plain = docker(product('tiny-tally', []));
  assert.equal(plain.status, 'n/a', JSON.stringify(plain));
  const withDb = docker(product('rota-meals', [{ id: 'supabase', use: 'supabase' }]));
  assert.notEqual(withDb.status, 'n/a', 'a product with a local database needs Docker');
  // Verify's attack scan asks for it by name (doctor --only docker): then it applies to any product.
  assert.notEqual(docker(product('tiny-tally-2', []), '--only', 'docker').status, 'n/a');
});

test('Impeccable is part of each product, never the whole computer: the design step adds it to a product that lacks it', async () => {
  const { sandbox } = await import('./helpers.mjs');
  const s = sandbox();
  const old = join(s.root, 'older-product');
  mkdirSync(join(old, 'product'), { recursive: true });
  writeFileSync(join(old, 'product', 'services.json'), JSON.stringify({ services: [] }));
  const gate = (...a) => {
    const r = spawnSync('node', [script('doctor.mjs'), '--stage', 'build', '--json', '--all', ...a], { encoding: 'utf8', env: { ...s.env, FOUNDER_STATE_DIR: join(s.root, 'state') } });
    return JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))).items.find((i) => i.id === 'impeccable') ?? { status: 'ok' };
  };
  assert.equal(gate().status, 'n/a', 'outside a product, nothing to install');
  assert.equal(gate('--product', old).status, 'missing', 'a product made before this, or adopted, lacks it');
  spawnSync('node', [script('doctor.mjs'), '--stage', 'build', '--product', old, '--only', 'impeccable', '--fix'], { encoding: 'utf8', env: { ...s.env, FOUNDER_STATE_DIR: join(s.root, 'state') } });
  const settings = JSON.parse(readFileSync(join(old, '.claude', 'settings.json'), 'utf8'));
  assert.equal(settings.enabledPlugins['impeccable@impeccable'], true);
  assert.equal(gate('--product', old).status, 'ok');
  assert.doesNotMatch(readFileSync(join(s.root, 'claude.log'), 'utf8'), /plugin install(?![^\n]*--scope project)/, 'never for the whole computer');
});

test('adding Impeccable to a product keeps its own lint passing: Claude Code\'s settings folder is outside the lint', async () => {
  // R3: Claude Code writes .claude/settings.json with 2-space indents; the product's Biome (tabs) failed `pnpm check` on it.
  const { sandbox } = await import('./helpers.mjs');
  const s = sandbox();
  const dir = join(s.root, 'older-with-lint');
  mkdirSync(join(dir, 'product'), { recursive: true });
  writeFileSync(join(dir, 'product', 'services.json'), JSON.stringify({ services: [] }));
  writeFileSync(join(dir, 'biome.json'), JSON.stringify({ formatter: { indentStyle: 'tab' }, files: { ignoreUnknown: false } }));
  spawnSync('node', [script('doctor.mjs'), '--stage', 'build', '--product', dir, '--only', 'impeccable', '--fix'], { encoding: 'utf8', env: { ...s.env, FOUNDER_STATE_DIR: join(s.root, 'state') } });
  const biome = JSON.parse(readFileSync(join(dir, 'biome.json'), 'utf8'));
  assert.deepEqual(biome.files.includes, ['**', '!**/.claude']);
  assert.equal(biome.files.ignoreUnknown, false, 'the rest of the config is kept');
});
