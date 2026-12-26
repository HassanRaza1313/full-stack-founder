// The product's own words, getting found, and videos: what one part writes, the part that reads it can use.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { plugin } from './helpers.mjs';

const run = promisify(execFile);
const card = (s) => readFileSync(join(plugin, 'skills', s, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');

test('a new product\'s glossary has the shape the shipped domain-modeling skill writes, and its rules point to it', () => {
  const repo = join(plugin, 'templates', 'product'); // setup copies both files as they are
  const glossary = readFileSync(join(repo, 'GLOSSARY.md'), 'utf8');
  const upstream = readFileSync(join(plugin, 'vendor', 'pocock', 'domain-modeling', 'GLOSSARY-FORMAT.md'), 'utf8');
  const entry = /^\*\*[^*]+\*\*:\r?\n.+\r?\n_Avoid_: .+$/m;
  assert.match(upstream, entry, 'the skill still writes entries this way: a change upstream means changing the template');
  assert.match(glossary, entry); assert.match(glossary, /^## Language$/m); assert.match(upstream, /^## Language$/m);
  assert.doesNotMatch(glossary, /^\|/m, 'no table: two formats in one file');
  assert.match(readFileSync(join(repo, 'CLAUDE.md'), 'utf8'), /`GLOSSARY\.md`/, 'every session in the product is told to use it');
});

test('getting found: the AI-crawler check the card runs tells an open site from a blocked one', async () => {
  const path = (await run(process.execPath, [join(plugin, 'scripts', 'skill.mjs'), 'ai-seo'])).stdout.trim();
  const script = join(path, '..', 'scripts', 'check-ai-crawlers.mjs');
  assert.ok(existsSync(script) && card('market').includes('check-ai-crawlers.mjs'));
  // The template's robots.ts, as a founder's site serves it, and one that shuts AI search out.
  const rules = readFileSync(join(plugin, 'templates', 'product', 'apps', 'web', 'app', 'robots.ts'), 'utf8').match(/userAgent: "(.+?)", allow: "(.+?)", disallow: "(.+?)"/);
  const open = `User-agent: ${rules[1]}\nAllow: ${rules[2]}\nDisallow: ${rules[3]}\n`;
  const check = async (robots) => {
    const site = createServer((q, r) => r.end(q.url === '/robots.txt' ? robots : '<h1>Hi</h1>')).listen(0); await once(site, 'listening');
    try { return (await run(process.execPath, [script, `http://localhost:${site.address().port}`]).catch((e) => e)).stdout; } finally { site.close(); }
  };
  const line = (out) => out.split('\n').find((l) => l.includes('OAI-SearchBot')) ?? out;
  const [allowed, blocked] = [line(await check(open)), line(await check('User-agent: OAI-SearchBot\nDisallow: /\n'))];
  assert.match(allowed, /allow/i); assert.match(blocked, /block|disallow/i); assert.notEqual(allowed, blocked);
});
