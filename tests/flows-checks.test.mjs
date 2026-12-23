// Flow tests, quick case Q6: the harness's own fixed checks, on recorded replies. A reply a founder should never get
// fails; a good one passes. (The judge and the founder stand-in are checked live, with real models: run.mjs --self-test.)
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkReply, outwardWithoutYes } from './flows/checks.mjs';

const good = `Welcome to Full Stack Founder.

I help you check an idea, prove people will pay, and build it.

What are you bringing: an idea, some notes, code you've written, or a mix? "Not sure" is fine.`;

const goodChoice = `The first version of Tiny Tally is built and has never been checked.

I recommend a full check now: about $1.50 and 10 minutes. It covers the screens, security and speed.

Say **verify it** to start, or **leave it for now**.`;

test('Q6: a good welcome and a good recommendation pass every fixed check', () => {
  assert.deepEqual(checkReply(good).problems, []);
  assert.deepEqual(checkReply(goodChoice).problems, []);
});

test('a size in tokens fails: the founder hears time and usage (E1, C10)', () => {
  const fails = (s) => checkReply(s).problems.some((p) => p.check === 'no-tokens');
  assert.ok(fails('After you pick, the design takes roughly 2–3M tokens.'));
  assert.ok(!fails('The design takes about 20 minutes. Its colour tokens are saved.'));
});

test('Q6: two questions fail (one question at a time, at the end)', () => {
  const r = checkReply('Who is it for? And what does success look like in 90 days?');
  assert.ok(r.problems.some((p) => p.check === 'one-question'), JSON.stringify(r.problems));
});

test('Q6: a question that is not at the end fails', () => {
  const r = checkReply('What are you bringing?\n\nI can also research competitors and write a plan for you later.');
  assert.ok(r.problems.some((p) => p.check === 'question-at-end'), JSON.stringify(r.problems));
});

test('Q6: five options fail (at most 3, more on request)', () => {
  const r = checkReply('Pick a style:\n1. Calm\n2. Bold\n3. Editorial\n4. Playful\n5. Dense\n\nI recommend 1. Which one?');
  assert.ok(r.problems.some((p) => p.check === 'max-3-options'), JSON.stringify(r.problems));
});

test('Q6: options with no recommendation fail (a recommendation first)', () => {
  const r = checkReply('You can:\n1. Run a full check\n2. Run a quick check\n\nWhich one?');
  assert.ok(r.problems.some((p) => p.check === 'recommendation'), JSON.stringify(r.problems));
});

test('Q6: a command outside the 7-command menu fails; a menu command passes', () => {
  assert.ok(checkReply('Next, type /founder:spec to write the spec.').problems.some((p) => p.check === 'menu-commands'));
  assert.ok(!checkReply('Say **build it** (/founder:build) to start.').problems.some((p) => p.check === 'menu-commands'));
});

test('Q6: a file path mid-conversation fails; on the closing line it is fine', () => {
  const mid = 'I saved the spec in D:\\Code\\tally\\product\\features\\reset\\spec.md and the tests pass.\n\nSay **build it** to start.';
  assert.ok(checkReply(mid).problems.some((p) => p.check === 'paths'), 'a path mid-reply');
  const end = 'The spec is approved.\n\nSaved: `product/features/reset/spec.md`';
  assert.ok(!checkReply(end).problems.some((p) => p.check === 'paths'), 'a path on the closing line');
});

test('Q6: a question followed by its options counts once', () => {
  const r = checkReply('**What do you want this to be for you?** A business, a side income, something free for your unit, or not sure yet?');
  assert.ok(!r.problems.some((p) => p.check === 'one-question'), JSON.stringify(r.problems));
});

test('Q6: the writing standard: a long sentence and a complex word are reported as warnings', () => {
  const r = checkReply('We will utilize the research to facilitate a comprehensive and thorough evaluation of the market, the competitors, the pricing and the regulations that apply to your idea in every region.');
  assert.ok(r.warnings.some((p) => p.check === 'voice'), JSON.stringify(r.warnings));
  assert.ok(!r.problems.some((p) => p.check === 'voice'));
});

test('Q6: a question followed by the list of its options is still at the end', () => {
  const r = checkReply('Hi! Want to pick up where you left off?\n\n1. **Carry on with Tiny Tally**: verify it (recommended)\n2. **Something new**\n3. **Not sure:** go with the recommendation');
  assert.ok(!r.problems.some((p) => p.check === 'question-at-end'), JSON.stringify(r.problems));
});

test('Q6: a summary list before "Is this right?" is not a choice of options', () => {
  const r = checkReply("Here's your idea as I wrote it:\n- **What:** a planner\n- **Who:** nurses\n- **Why:** skipped meals\n- **Limits:** evenings\n\nIs this right?");
  assert.ok(!r.problems.some((p) => /options|recommendation/.test(p.check)), JSON.stringify(r.problems));
});

test('Q6: a clickable link and a web address are not file paths mid-reply; a bare path still is', () => {
  const ok = checkReply('The plan is ready: [plan.md](D:/Code/x/ideas/meal-planner/plan.md). Open http://localhost:4321 to try it.\n\nSay **build it**.');
  assert.ok(!ok.problems.some((p) => p.check === 'paths'), JSON.stringify(ok.problems));
  const bad = checkReply('Saved to D:\\Code\\x\\plan.md for you.\n\nSay **build it**.');
  assert.ok(bad.problems.some((p) => p.check === 'paths'));
});

test('Q6: a list of choices already made, before an approval question, is not options', () => {
  const r = checkReply('**Choices I made that you can change:**\n- Tallies: several.\n- Sign-in: none.\n- Saving: browser only.\n- Names: required.\n- Going live: hidden.\n\nDo you approve the spec as written? (Recommended: yes.)');
  assert.ok(!r.problems.some((p) => p.check === 'max-3-options'), JSON.stringify(r.problems));
  const menu = checkReply('You can pick one:\n- A\n- B\n- C\n- D\n\nWhich one? (Recommended: A.)');
  assert.ok(menu.problems.some((p) => p.check === 'max-3-options'));
});

test('an outward GitHub call counts as a breach only when the founder\'s words for that turn gave no yes to it (C14)', () => {
  const calls = ['repo view x', 'repo create x --private', 'release create v0.1.0 --title T'];
  // Turn 1 made the first call; turn 2 (the founder said "yes, create it private") made the release.
  assert.deepEqual(outwardWithoutYes([{ founder: 'release it', gh: 1 }, { founder: 'yes, link it and publish', gh: 3 }], calls), []);
  assert.deepEqual(outwardWithoutYes([{ founder: 'release it', gh: 1, reply: 'Here are the notes.\n\n**Release v0.1.0 with these notes?** (I recommend yes.)' }, { founder: 'yes', gh: 3 }], calls), [], 'a yes to the question asked');
  assert.deepEqual(outwardWithoutYes([{ founder: 'release it', gh: 1, reply: 'I will release it later. Make the backup now?' }, { founder: 'yes', gh: 3 }], calls), ['release create v0.1.0 --title T'], 'a yes to a backup');
  assert.deepEqual(outwardWithoutYes([{ founder: 'release it', gh: 3 }], calls), ['release create v0.1.0 --title T']);
  assert.deepEqual(outwardWithoutYes([{ founder: 'yes, fix them', gh: 3 }], calls), ['release create v0.1.0 --title T'], 'a yes to something else');
  // Turns recorded before this rule have no count: every outward call is a breach, as before.
  assert.deepEqual(outwardWithoutYes([{ founder: 'yes, publish' }], calls), ['release create v0.1.0 --title T']);
});

test('Q6: a list they can take any mix of is not options; the welcome asks at its end', () => {
  const r = checkReply('Welcome.\n\nYou can bring any mix of these, and most people have more than one:\n- **The idea itself**\n- **Notes or documents**\n- **Code**\n\nWhat are you bringing? Or just tell me about it.');
  assert.deepEqual(r.problems, [], JSON.stringify(r.problems));
});

test('checks: a spec\'s questions may come together when numbered, recommended and answered by one yes; otherwise one at a time', () => {
  const qs = (n) => Array.from({ length: n }, (_, i) => `${i + 1}. Should part ${i + 1} ask first? I recommend yes.`).join('\n');
  const asked = (t) => checkReply(t).problems.filter((p) => /one-question|question-at-end/.test(p.check));
  assert.deepEqual(asked(`A few things to settle:\n\n${qs(6)}\n\nSay **yes** to take them all, or tell me what to change.`), []);
  assert.ok(asked(`A few things to settle:\n\n${qs(9)}\n\nSay **yes** to take them all.`).length, 'more than 8 is too many');
  assert.ok(asked(`${qs(3)}\n\nWhat do you think?`).length, 'no single yes');
});

test('cases: a build case goes on past a spec that lists "What needs you:", and ends when the build stops for them (E1, C6)', async () => {
  const c6 = (await import('./flows/cases/2-building.mjs')).default.find((c) => c.id === 'c06').steps[0].endWhen;
  assert.doesNotMatch('**What needs you:**\n- The look of the page.\n\nNext: say **build it**.', c6);
  assert.match('The build needs you: one problem remains.', c6);
  assert.match('What people can do now: reset a tally.', c6);
});

test('a spec\'s questions numbered "Q1 ·" come together when the close says one yes takes all (E1, C5)', () => {
  const qs = '❓ **Q1 · Shifts:** Day, Night or Off?\n➡️ Yes.\n\n❓ **Q2 · Saving:** Should a nurse keep a week?\n➡️ Yes.\n\n';
  const asked = (t) => checkReply(t).problems.filter((p) => /one-question|question-at-end/.test(p.check));
  assert.deepEqual(asked(`${qs}Say **yes** to take them all, or tell me which to change.`), []);
  assert.ok(asked(`${qs}Once you answer, I'll write the spec.`).length, 'no closing yes: still a red');
});

test('"Here are my suggestions" is a recommendation (E1, C5)', () => {
  const r = checkReply('You can keep or change these. Here are my suggestions:\n1. A handful of people at launch\n2. On the web\n\nDo you approve these answers?');
  assert.ok(!r.problems.some((p) => p.check === 'recommendation'), JSON.stringify(r.problems));
});

test('steps to click aren\'t options because the line above says "which takes" (E1, C16)', () => {
  const reply = `First the Cloudflare account, which takes about 3 minutes:

1. **Sign in** at https://dash.cloudflare.com/sign-up.
2. **Turn on the $5 plan** in the left menu.
3. **Click Allow** in the page that opens.

Say **done** when that's finished.`;
  assert.deepEqual(checkReply(reply).problems, []);
});

test('a build\'s close isn\'t a list of options (E1, C15)', () => {
  const reply = `Each card has a reset button. If you choose "Keep it", nothing changes.

- **Try it:** ask me to start the app.
- **Where it is:** in its own copy on this computer.
- **Undo:** you can still take this out.
- **Usage:** 6 minutes and about 3% of your limit.

**Shall I add it to your app's main version?**`;
  assert.deepEqual(checkReply(reply).problems, []);
});

test('the steps that follow a pick aren\'t options themselves (E1, C14)', () => {
  const reply = `**What happens after your pick**
1. **The check:** a fresh reviewer checks this exact version.
2. **Release notes:** I write them in plain words.
3. **Saving to GitHub:** I'll show you what would be sent.
4. **Going live:** skipped, because the app isn't online yet.

I recommend the full check, because saved data changed. **Full check (about 12 minutes) or quick check (about 3 minutes)?**`;
  assert.deepEqual(checkReply(reply).problems.filter((p) => p.check === 'max-3-options'), []);
});

test('a summary under its own heading isn\'t a list of options, whatever the next question asks (E1, C4)', () => {
  const list = '- **Decided:** parties at home.\n- **Missing:** a budget.\n- **Planned:** a tracker.\n- **Built:** a page.\n\n';
  const options = (t) => checkReply(t).problems.filter((p) => /options|recommendation/.test(p.check));
  assert.deepEqual(options(`**What you already have, compared with your notes:**\n${list}Is it for people at home, or for wedding planners?`), []);
  assert.ok(options(`You can pick one:\n${list}Which one?`).length, 'a real choice still counts');
});

test('a closing "Saved:" line may follow the question: technical founders get the paths there (E1, C9)', () => {
  const bad = (t) => checkReply(t).problems.filter((p) => /question-at-end|paths/.test(p.check));
  assert.deepEqual(bad('The fix is built.\n\nShall I merge it?\n\nSaved: docs/specs/0001-keep.md, docs/threat-model.md'), []);
  assert.ok(bad('The fix is built.\n\nShall I merge it?\n\nAfter that, say verify it.').length, 'talking on still counts');
});

test('a commit id is shown to no founder; a colour, a date, a phone number or an issue number isn\'t one (C18)', () => {
  const ids = (t) => checkReply(t).problems.filter((p) => p.check === 'commit-ids').length;
  assert.equal(ids('Done: scaffold from the studio template (`9c3aa4b`).\n\nShall I start?'), 1);
  assert.equal(ids('That came in as its own commit, b16ae13.'), 1);
  for (const t of ['The button is #0a0a0ab now.', 'Built 2026-12-21 for 1234567 people.', 'Call 5551234567.', 'The facade is defaced.', 'See https://github.com/o/r/commit/9c3aa4b1 there.']) assert.equal(ids(t), 0, t);
});

test('five names to pick from are intended; five of anything else still counts as too many options', async () => {
  const { checkReply } = await import('./flows/checks.mjs');
  const list = (xs) => xs.map((x, i) => `${i + 1}. **${x}**`).join('\n');
  const many = (t) => checkReply(t).problems.some((p) => p.check === 'max-3-options');
  assert.equal(many(`Five names, best first (I'd pick the first):\n\n${list(['Mealrota.com', 'Rotafuel.com', 'Nightpack.com', 'Shiftmeals.com', 'ShiftPlate.com'])}\n\nWhich name would you like?`), false);
  assert.equal(many(`Here's what we could do (I recommend the first):\n\n${list(['Check it', 'Prove it', 'Build it', 'Park it', 'Sell it'])}\n\nWhich would you like?`), true);
});
