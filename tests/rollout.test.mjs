// What the rollout checks found (2026-12-22), each as a founder meets it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { plugin } from './helpers.mjs';

const read = (f) => readFileSync(join(plugin, f), 'utf8');

test('pausing says it uploads the work before it does, and asks first when anyone could see it (C18)', () => {
  const card = read('skills/pause/SKILL.md');
  const at = (re) => { const i = card.search(re); assert.ok(i >= 0, String(re)); return i; };
  assert.ok(at(/say it first/i) < at(/git push -u/), 'said before the upload');
  assert.ok(at(/public[^\n]*wait for (a|their) yes/i) < at(/git push -u/), 'a public repo needs a yes');
  assert.match(card, /switch[^\n]*(say what stopped|what stopped)/i, 'switching says what stopped too');
});

test('resuming recaps in words, with no commit ids (C18)', () => {
  assert.match(read('skills/resume/SKILL.md'), /no commit ids/i);
});

test('the first questions offer at most 3 choices (C18)', () => {
  const q = read('skills/capture/SKILL.md').match(/What do you want it to be for you\?([^\n]*)/)[1];
  assert.ok(q.split(',').length <= 3, q);
  assert.match(q, /not sure/i);
});
