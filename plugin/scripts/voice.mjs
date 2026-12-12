#!/usr/bin/env node
// Checks text the founder reads against the plugin's writing standard (references/journey.md, "How to write"):
// short sentences (ASD-STE100: at most 20 words in an instruction, 25 in a description), plain words instead of
// complex ones, no figurative phrases, active voice. Used by the tests on every fixed message, and by agents on a
// file the founder will read.
//   node voice.mjs <file...> | --text "<text>"   → { ok, problems: [{ where, sentence, problem }] }
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Complex word → the simple word to use (STE: use approved, simple words; one word, one meaning).
export const SIMPLER = {
  utilize: 'use', utilise: 'use', leverage: 'use', facilitate: 'help', commence: 'start', terminate: 'stop',
  approximately: 'about', additional: 'more', subsequently: 'then', prior: 'before', sufficient: 'enough',
  numerous: 'many', obtain: 'get', require: 'need', requires: 'needs', assist: 'help', ascertain: 'find out',
  endeavor: 'try', endeavour: 'try', demonstrate: 'show', initiate: 'start', modify: 'change', purchase: 'buy',
  regarding: 'about', therefore: 'so', however: 'but', nevertheless: 'but', whereas: 'but', thus: 'so',
  seamless: 'smooth', seamlessly: 'smoothly', robust: 'strong', leverages: 'uses', utilizes: 'uses',
  functionality: 'feature', methodology: 'method', optimal: 'best', optimize: 'improve', empower: 'let',
  streamline: 'simplify', holistic: 'complete', synergy: '(say what it does)', paradigm: 'model',
};
// Figurative phrases and flourishes (mannered prose): say the literal thing instead.
export const MANNERED = [
  'earns its keep', 'worth its weight', 'under the hood', 'heavy lifting', 'out of the box', 'a breeze', 'like magic',
  'bulletproof', 'sweet spot', 'in a nutshell', 'game.?changer', 'deep dive', 'no.?brainer', 'secret sauce',
  'low.?hanging fruit', 'move the needle', 'at the end of the day', 'silver bullet', 'north star(?! metric)',
  'beats describing', 'shines', 'superpower', 'magic', 'journey', 'unlock', 'supercharge', 'dial', 'knob',
  'in the weeds', 'on autopilot', 'fly blind', 'gold standard', 'battle.?tested', 'rock.?solid', 'peace of mind',
  'heavy.?weight', 'light.?weight', 'sits behind', 'falls due', 'the ball', 'land(?:s|ed)? (?:a|the) ', 'wall of text',
  'one-way door', 'two-way door', 'ratchet', 'fig leaf', 'dark factory', 'nail(?:s|ed)? it', 'kick(?:s|ed)? off',
  'dive into', 'buckle', 'hit the ground', 'from scratch', 'well-made phone',
];
const COMPLEX = new RegExp(`\\b(${Object.keys(SIMPLER).join('|')})\\b`, 'i');
const FIGURE = new RegExp(`\\b(${MANNERED.join('|')})(?![\\w-]*\\.(?:md|mjs|json))(?! links?)`, 'i');
// Passive voice: a form of "to be" and a past participle, with "by" after it (the clear cases only).
const PASSIVE = /\b(is|are|was|were|be|been|being)\s+(\w+ed|done|made|given|taken|shown|seen|written|built|sent|kept|found|known)\s+by\b/i;
const IMPERATIVE = /^(add|ask|check|choose|click|close|copy|do|edit|enter|fill|find|give|go|keep|look|make|move|open|pick|put|read|remove|run|save|say|see|send|set|show|sign|start|stop|tell|try|type|use|wait|write)\b/i;

/** Plain text from markdown: no code, links' targets, tables' bars or list markers. */
export function prose(text) {
  return String(text)
    .replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, 'X').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'X').replace(/^\s*[-*>|#]+\s*/gm, '').replace(/\*\*|__/g, '').replace(/\|/g, '. ');
}
/** Sentences: split at . ! ? : ; and line ends (a list item or a heading is its own sentence). */
export const sentences = (text) => prose(text).split(/(?<=[.!?;])\s+|\n+|:\s+(?=[A-Z"“])/).map((s) => s.trim()).filter((s) => /[a-z]{2}/i.test(s));
const words = (s) => s.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;

/** The problems in one text: each sentence that is too long, uses a complex word, a figure, or the passive. */
export function check(text, where = 'text') {
  const problems = [];
  for (const s of sentences(text)) {
    const n = words(s);
    const max = IMPERATIVE.test(s) ? 20 : 25;
    if (n > max) problems.push({ where, sentence: s, problem: `${n} words: at most ${max} (split it)` });
    const c = s.match(COMPLEX); if (c) problems.push({ where, sentence: s, problem: `"${c[1]}": say "${SIMPLER[c[1].toLowerCase()]}"` });
    const f = s.match(FIGURE); if (f) problems.push({ where, sentence: s, problem: `"${f[1]}" is figurative: say the literal thing` });
    if (PASSIVE.test(s)) problems.push({ where, sentence: s, problem: 'passive: say who does it' });
  }
  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const problems = args[0] === '--text' ? check(args.slice(1).join(' ')) : args.flatMap((f) => check(readFileSync(f, 'utf8'), f));
  console.log(JSON.stringify({ ok: !problems.length, problems }, null, 1));
  process.exit(problems.length ? 1 : 0);
}
