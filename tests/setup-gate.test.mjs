// The front door every stage goes through: its gate runs doctor.mjs for that stage and product, and setup installs or
// guides what's missing. These tests run the doctor as a stage gate does, on products a founder would have.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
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
