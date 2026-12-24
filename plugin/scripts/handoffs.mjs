// What one stage hands the next (references/stages.md), read in one place: the stage that writes a file checks it with
// `problems` (done.mjs), and the stage that uses it reads it with the same functions. So a stage can change how it
// works, or which expert skill does it, and as long as these pass, the next stage doesn't notice.
import { PARTS } from './trim-template.mjs';

const header = (text) => text.match(/^\s*---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? text; // an older file without a header: its lines count anywhere
/** One line of a file's header, without a note after it ("db, auth   # from the answers" → "db, auth"). */
const field = (text, name) => header(text).match(new RegExp(`^${name}:[ \\t]*(.*)$`, 'im'))?.[1].replace(/(^|\s)#.*$/, '').trim() ?? '';
const has = (text, heading) => new RegExp(`^## ${heading}\\b`, 'mi').test(text);

/** The spec's user stories: [{ n: '1', text: '**Tick an item.** As a shopper…' }]. Build traces each number to a test. */
export function storiesOf(spec) {
  const section = spec.split(/^## /m).find((s) => /^User stories/i.test(s)) ?? '';
  return [...section.matchAll(/^(\d+)\.\s+(.+)$/gm)].map((m) => ({ n: m[1], text: m[2].trim() }));
}

/** How the product is built: its stack ('template', 'custom' or '') and the template parts it uses (null: not said). */
export function architectureOf(text) {
  const parts = field(text, 'parts').toLowerCase();
  return { stack: field(text, 'stack').match(/^(template|custom)\b/)?.[1] ?? '', parts: parts ? parts.split(',').map((p) => p.trim()).filter(Boolean) : null };
}

const PLAN = ["Who it's for", 'The problem and the promise', 'Why it wins', 'The first version', 'Price and the money', 'Risks', 'Still untested', 'Changed from your idea'];

/** What's missing before the next stage can start from this file: [{ what, do }], empty when it's ready. */
export const problems = {
  plan(text) {
    const out = PLAN.filter((h) => !has(text, h)).map((h) => ({ what: `plan.md has a "## ${h}" section`, do: 'the plan agent, one edit' }));
    const words = text.replace(/^---[\s\S]*?---/, '').split(/\s+/).filter(Boolean).length;
    if (words > 1000) out.push({ what: `plan.md fits two pages (${words} words, at most about 900)`, do: 'the plan agent: cut it to two pages' });
    if (!/^approved:\s*\d{4}-\d\d-\d\d/m.test(text)) out.push({ what: 'the founder approved the plan (approved: <date>)', do: 'show the plan; on their yes, set approved: <today>' });
    return out;
  },
  architecture(text, { existingCode = false } = {}) {
    const { stack, parts } = architectureOf(text);
    const out = [];
    if (!stack) out.push({ what: 'architecture.md\'s header says "stack: template" or "stack: custom"', do: 'add the line' });
    if (stack === 'custom' && !existingCode && !has(text, 'Scaffold')) out.push({ what: 'a custom stack has a "## Scaffold" section (the starter commands)', do: 'the architect, one edit' });
    if (stack === 'template') {
      if (!parts) out.push({ what: 'architecture.md\'s header lists the template parts it uses ("parts: db, auth", or "parts: none")', do: 'add the line: without it, the product gets every part' });
      const unknown = (parts ?? []).filter((p) => p !== 'none' && !PARTS[p]);
      if (unknown.length) out.push({ what: `every part in "parts:" exists (not ${unknown.join(', ')}; there are ${Object.keys(PARTS).join(', ')})`, do: 'fix the line; something the template doesn\'t have is a ticket, not a part' });
    }
    return out;
  },
  spec(text, { threatModel = true } = {}) {
    const out = [];
    const ns = storiesOf(text).map((s) => s.n);
    if (!/^approved\b/i.test(field(text, 'status'))) out.push({ what: 'the founder approved the spec (status: approved in its header)', do: 'show the spec; on their yes, set status: approved' });
    if (!ns.length) out.push({ what: 'the spec lists its stories, numbered, under "## User stories" (the build traces each number to a test)', do: 'put them under that heading as "1. …", "2. …"' });
    if (new Set(ns).size < ns.length) out.push({ what: 'each user story has a number of its own', do: 'number them 1, 2, 3…' });
    if (!threatModel && !/^short\b/.test(field(text, 'path'))) out.push({ what: 'the threat model exists (docs/threat-model.md)', do: 'spec step 5' });
    return out;
  },
  design(text) {
    return ['Tokens', 'Components', 'Screens'].filter((h) => !has(text, h)).map((h) => ({ what: `DESIGN.md has a "## ${h}" section`, do: 'design brief A (the contract)' }));
  },
};
