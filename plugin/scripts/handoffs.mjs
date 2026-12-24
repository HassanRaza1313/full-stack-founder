// What one stage hands the next (references/stages.md), read in one place: the stage that writes a file checks it with
// `problems` (done.mjs), and the stage that uses it reads it with the same functions. So a stage can change how it
// works, or which expert skill does it, and as long as these pass, the next stage doesn't notice.
import { PARTS } from './trim-template.mjs';

const header = (text) => text.match(/^\s*---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? text; // an older file without a header: its lines count anywhere
/** One line of a file's header, without a note after it ("db, auth   # from the answers" → "db, auth"). */
const field = (text, name) => header(text).match(new RegExp(`^${name}:[ \\t]*(.*)$`, 'im'))?.[1].replace(/(^|\s)#.*$/, '').trim() ?? '';
/** A line an agent wrote by hand, however it's dressed: "scope: full", "**Scope:** full", "- **scope**: full". */
const line = (text, name) => text.match(new RegExp(`^[\\s>*_-]*${name}[*_]*:[*_]*[ \\t]*(.+)$`, 'im'))?.[1].trim() ?? '';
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

/** The date the founder said the brief is right, or '' while it's a draft. */
export const briefConfirmed = (text) => line(text, 'confirmed').match(/^\d{4}-\d\d-\d\d/)?.[0] ?? '';

/** Where an idea stands, from its verdict's header: { stage, light, score, call, date }, '' for what isn't there. */
export const verdictOf = (text) => Object.fromEntries(['stage', 'light', 'score', 'call', 'date'].map((k) => [k, header(text) === text ? '' : field(text, k)]));

/** What a security check covered: 'full', 'changes' or '' when it doesn't say. */
export const checkScope = (audit) => line(audit, 'scope').match(/^(full|changes)/i)?.[1].toLowerCase() ?? '';

/** A release check's result: its first word of the two, so a PASS may still tell what an earlier check found (C13). */
export const releaseResult = (audit) => audit.match(/\b(PASS|ISSUES)\b/)?.[1] ?? '';

/** How many serious problems are still open, from STATE.md's Security line; null when it doesn't say. */
export const openSerious = (state) => { const n = state.match(/^- \*\*Security:\*\*.*?\bP1:?\s*(\d+)/m)?.[1]; return n === undefined ? null : Number(n); };

/** App code, not notes, tests or lockfiles: a change here is one customers can feel. */
export const isAppFile = (f) => !/(^|\/)(product|docs|audits|\.artifacts|\.claude)\//.test(f) && !/(\.test|\.spec)\.|lock\.ya?ml$|-lock\.json$|\.md$/.test(f);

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
  verdict(text) {
    const v = verdictOf(text);
    const out = [];
    if (!/^(checked|proven)$/.test(v.stage)) out.push({ what: 'stage: must be checked or proven', do: 'add the line' });
    if (!/^(green|yellow|red)\b/.test(v.light)) out.push({ what: 'light: must be green, yellow or red', do: 'add the line' });
    if (v.stage === 'proven' && !/^\d+(\.\d+)?\/10$/.test(v.score)) out.push({ what: 'score: is missing (a proven idea has one, like 7/10)', do: 'add the line' });
    if (!v.call) out.push({ what: 'call: is missing', do: 'add the line' });
    if (!/^\d{4}-\d\d-\d\d$/.test(v.date)) out.push({ what: 'date: must be a date, like 2026-12-01', do: 'add the line' });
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
