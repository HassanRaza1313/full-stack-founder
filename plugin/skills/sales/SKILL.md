---
name: sales
description: Founder-led sales for any idea or product. ICP, qualified prospects or problem-holders to talk to, outreach drafts you send, sales assets, pipeline, call prep and summaries. Personal data stays in the media folder.
argument-hint: "company | icp | prospects [--signal] | import <csv> | outreach | assets | pipeline | call <prep|summary>   [target]"
disable-model-invocation: true
user-invocable: false
---

# /founder:sales

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`, `knowledge.md`. Gate: `showcase` (`company` needs only `ideas`: it writes files). Names and contacts live only in `<media>/<Name>/Sales/`; repo files carry counts and patterns.

| Item | Does | Saves |
|---|---|---|
| `icp` | Built from `product/plan.md`'s **Who it's for**, personas, `segments`, `/founder:listen` and wins: an ICP paragraph, a pass/fail checklist, triggers, disqualifiers, where these people are found. Then one `architect` reads the `prospecting`, `offers` and `cold-email` skills by path and writes the **rubric**: which buying signals count and how much, what disqualifies a lead, the follow-up rhythm and the daily cap, as plain bullets plus a `json` block for the script. The founder approves it in plain words | `sales/icp/<date>.md`, `sales/icp/rubric.md` |
| `prospects` | `prospecting` skill in a `researcher` (it reads the ICP; run `icp` first if missing): 15–25 accounts or contacts, each with fit evidence and a source URL, saved as a CSV. **`--signal`:** 10–15 people who have the problem, from public posts, communities and competitor reviews, to *talk to*, not sell to. Then `pipeline.mjs import` adds them | CSV in Sales/; `sales/prospects/<date>.md` (counts and sources only) |
| `import <csv>` | Leads the founder already has (any tool's export, or a sheet they typed): `pipeline.mjs import` removes duplicates, scores them against the rubric and adds them | Sales/`pipeline.csv` |
| `company` ("a company wants to try it") | One page for selling to an organisation: who decides, a 30-day trial with one team, who to tell what each week. **Selling to a company** below | `Sales/companies/<company>.md`; `sales/company-trial.md` (the same plan with roles, no names) |
| `outreach` | `cold-email` skill in a `builder`: for each lead `pipeline.mjs due` lists, a first message about their situation, or the follow-up that's due. Up to the daily cap | **Email:** Gmail drafts when the Gmail connector is on (the founder reviews and sends each one; never send), otherwise `Sales/outreach/<date>.md`. **LinkedIn:** copy-ready messages in `Sales/outreach/<date>-linkedin.md`, one per lead with their profile link: LinkedIn has no messaging API, and automating it gets accounts banned |
| `assets` | `sales-enablement` skill in a `builder`: one-pager, objection handling (from `competitors` and real replies), demo script, case study once results exist | `sales/assets/`; PDFs in media |
| `pipeline` | The founder says what happened ("Maya replied, wants a demo Friday"); `pipeline.mjs move <id> <status>` records it. Then `due` lists today's follow-ups and new sends, and `stats` gives the counts. Customer signals become `/founder:idea note` evidence | `sales/pipeline/<date>.md` (from `stats`: stage counts, reply rate, objection themes; no names) |

**The script:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/pipeline.mjs" <import|score|move|due|stats> --file "<media>/<Name>/Sales/pipeline.csv" --rubric <knowledge folder>/sales/icp/rubric.md`. Stages: found → contacted → replied → demo → won or lost. It never sends anything.
| `leads` ("show my leads") | `pipeline.mjs rows` gives every lead as rows; the Sheets connector writes them to a **Leads** Sheet in the media folder's `Sales/` (created once, on the founder's yes), replacing what's there. The CSV stays the record: changes come back through `pipeline` ("Maya replied"), not by editing the Sheet. Without the connector: the CSV's path, to open in any spreadsheet | the Sheet's link in `STATE.md` |
| `call prep` · `call summary` | **Prep:** context, attendees' roles, agenda, 5 discovery questions. **Summary:** follow-up draft, pipeline update, anonymised quotes for `research/voice/` | — |

**Selling to a company** (an organisation pays, not the person who uses it):
1. **Read** the plan, the price and what the product stores about people. Then one question: "What do you know about them: who you've talked to, about how many people would use it, and what they use today? 'Not sure' is fine."
2. Say "about 3 minutes". **One `architect`** writes the page, at most one page, in plain words. Anything the founder didn't say is marked *(a guess)*, with how to find out:
   - **The people:** who decides (whose budget), who uses it, who can block it (IT, finance, legal, or someone whose work it changes), who the others listen to. One person can be two of these.
   - **Their day:** for each, what changes, what they gain, what they may lose or fear. For the team: the hours the trial takes, and what they can stop doing meanwhile.
   - **The trial:** 30 days, one team, one named person on their side. One number, measured before it starts and at the end, and the result that counts as "it worked". Agreed in writing before day 1, with the price after it (none set yet: suggest a figure per person a month, from the plan or what similar products charge, marked as a guess), and what happens to their data if they say no.
   - **Each week, 0 to 4:** who to tell what, and who it comes from. The person who decides goes first, before their team hears it.
   - **What they'll ask:** price, security, data, contract, each answered only from what's true today; "not yet" where it isn't. Never a certificate, customer or result they don't have. A contract goes to a lawyer.
3. **Show the whole page in the chat,** names and all: the people, their day, the trial, and weeks 0 to 4 as a short table. A summary leaves out the parts they need most. Then the first message, ready for the founder to send, link both files by name ("[the plan, with names](…)", "[the same without names](…)"), and ask for one thing: to confirm the guess that matters most (usually who decides).
4. **"The trial's over":** their number against the agreed one. It worked: ask for the price agreed. Nearly: one extension, with a date. It didn't: say so, ask why, delete their data as agreed. The reasons go to `/founder:idea note`, with no names.

**Rules:**
- **Sources:** public and free first. Use paid tools only if the user has one. No bulk scraping of LinkedIn or Google Maps.
- **The user reviews every list and sends every message.**
- **Compliance** (CAN-SPAM, GDPR, CASL): a real sender, an opt-out line, business contacts with a clear reason. At most 20–30 new contacts a day from a personal domain.

**Close** with what's ready, the user's action, and when to run `pipeline` again (about 3 days).
