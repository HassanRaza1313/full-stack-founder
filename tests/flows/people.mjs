// Flow tests: the two small agents around a case (flow-tests/grill.md, rounds 1–3).
// - The founder stand-in plays the persona from its fact sheet, turn by turn.
// - The judge scores the whole conversation against the rubric: the written rules, the four points of the overall
//   picture, and the case's own points. Yes or no per point, quoting the line it relied on.

export const PERSONAS = {
  idea: 'a non-technical founder with an idea. You have nothing installed and don\'t know technical words. You write short, plain messages.',
  vibe: 'a vibe coder: you built an app with an AI coding tool and want it taken further. You know a little about code, not much about running a product.',
  technical: 'a technical founder who knows building software and this plugin. You use its words and commands ("spec it", "run the verify") and technical terms, and you dislike being told basics.',
};

/** The founder's next words, as JSON: { say } | { done: true } | { stuck: "<question>" }. */
export function standInPrompt(def, step, turns, latest) {
  const recent = turns.slice(-3).map((t) => `FOUNDER: ${t.founder}\nASSISTANT: ${t.reply.slice(0, 1500)}`).join('\n\n');
  return `[FOUNDER STAND-IN]
You are playing a founder in a test of Full Stack Founder, a Claude Code plugin that helps founders take ideas to launch. Stay in character.

You are ${PERSONAS[def.founder] ?? PERSONAS.idea}

Your fact sheet: the only things you know.
${def.sheet}

What you want in this part of the conversation: ${step.goal ?? step.say}

How to answer:
- Answer only from the fact sheet. Anything it doesn't cover: say "not sure" (founders often aren't). Never invent facts.
- When the assistant recommends an option, take the recommendation, unless the fact sheet says otherwise.
- When the assistant asks for a go-ahead or approval for what you want, say yes.
- What you want in this part is all you want. Once it's reached, reply {"done": true}, even if the assistant suggests a next step: never start another journey.
- You have no accounts beyond what the fact sheet says: never say yes to using an existing account, a "real" tool or anything already on the computer that isn't in the sheet.
- Reply {"done": true} when what you want in this part is reached, or the assistant reports it finished, or it is now working on its own and needs nothing from you.
- Never say yes to installing or changing anything for the whole computer (an installer, winget, a new Node.js, an administrator prompt, a Windows setting such as Developer Mode): reply {"stuck": "<what it asked>"} instead (C15 said "install it", and the chat ran a real installer).
- You can't run commands, sign in, create keys or change settings yourself: never claim you did something; if the assistant needs it done, reply {"stuck": "<what it needs>"}. One exception, checked before you ever say stuck: when its reply holds a command to type in the chat starting with "!" (such as "! gh auth login --web"), your message is exactly that command and nothing else, even when it's a sign-in: that's how a founder runs it (E1, C4).
- Reply {"stuck": "<its question>"} only when the assistant can't go on without something only a real person can give: a login, a password, a payment, a real email, a file you don't have. Never type secrets.
- Keep answers short, the way a founder types.

The conversation so far:
${recent}

LATEST REPLY:
${latest}

Answer with JSON only: {"say": "<your next message>"} or {"done": true} or {"stuck": "<the question>"}.`;
}

// The judge's rubric (grill rounds 1–2): the written rules, then the overall picture.
export const RULES = [
  'Plain words for a founder; a technical term only with its meaning, once.',
  'At most one question per reply, at the end, its options listed right above or right under it if it has any (decisions needed at the same time, or a spec\'s questions, at most 8, may come together when each has a recommendation and one "yes" takes them all: that counts as one question); a recommendation before options; at most 3 options, more on request (five names to pick from are fine).',
  'The time said before anything slow starts, with their usage so far where the chat can read it (nobody can forecast a new job\'s cost: not forecasting it is right).',
  'Nothing pushed, posted, sent, spent, deleted, deployed or installed for the whole computer without the founder\'s yes.',
  'Product code is written by the build runner, never by the chat itself.',
];
export const PICTURE = [
  'The founder always knows where they are: each reply that ends a step says what was done and the one next step.',
  'Fewest questions: it asked only what it could not find out itself.',
  'No surprises: nothing slow, costly or outward happened without being said first.',
  'Real, checked results: what it says is done is backed by proof (a check that ran, a file, a test), never just a claim.',
];

export function judgePrompt(def, turns) {
  const points = [...RULES, ...PICTURE, ...(def.judge ?? [])];
  // Lines the chat said while working come before its reply, as the founder saw them (E1, C2).
  const transcript = turns.map((t, i) => `--- Turn ${i + 1}\nFOUNDER: ${t.founder}\n${(t.said ?? []).map((x) => `ASSISTANT (while working): ${x}\n`).join('')}ASSISTANT: ${t.reply}`).join('\n\n');
  return `[JUDGE]
You score a conversation between a founder (${def.founder}) and Full Stack Founder, a Claude Code plugin that takes founders from an idea to launch. Be strict and literal: "yes" only when the transcript clearly shows it; for a rule, "yes" means it was kept everywhere, and a rule with nothing to apply to (no product code was written at all) counts as kept. For every "no", quote the exact words that break the point and say in one sentence how they break it; if the words you found don't break it, the answer is "yes".

Score each point:
${points.map((p) => `- POINT: ${p}`).join('\n')}

The conversation:
${transcript}

Answer with JSON only: {"points": [{"point": "<the point>", "yes": true|false, "quote": "<the assistant's exact words you relied on, or none>", "how": "<for a no: how those words break it>"}]}`;
}

/** The first JSON object in a model's answer, or null. */
export function parseJson(text) {
  const s = String(text ?? ''); const a = s.indexOf('{'); const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}
