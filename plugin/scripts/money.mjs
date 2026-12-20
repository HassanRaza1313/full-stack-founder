#!/usr/bin/env node
// Check's rough money check: can this ever pay? Price × customers you can reach × cost to serve, by arithmetic, so no
// model spends tokens on sums. The numbers come from the research synthesis's `money` block (estimates with sources).
//   node money.mjs --from <research-synthesis.md> [--out <money-check.md>]
//   node money.mjs --price 20 --per month --reachable 40000 --conversion 1-3 --cost 4 [--fixed 300] [--out <file>]
// The synthesis carries a fenced block:  ```json money
//   { "price": 20, "per": "month", "reachable": 40000, "conversion": [1, 3], "costToServe": 4, "fixedMonthly": 300, "sources": ["..."] }
import { readFileSync, writeFileSync } from 'node:fs';
import { fail, parseArgs } from './lib.mjs';

/** The year-one picture at a low and a high conversion, break-even and a one-word result. Percentages are 0–100. */
export function moneyCheck({ price, per = 'month', reachable, conversion = [1, 3], costToServe = 0, fixedMonthly = 0 }) {
  for (const [k, v] of Object.entries({ price, reachable })) if (!(Number(v) > 0)) throw new Error(`"${k}" must be a number above 0`);
  const monthly = per === 'year' ? price / 12 : per === 'once' ? price / 24 : Number(price); // a one-off price spread over two years
  const margin = monthly - Number(costToServe);
  const [lo, hi] = (Array.isArray(conversion) ? conversion : typeof conversion === 'object' && conversion ? [conversion.low, conversion.high] : [conversion, conversion]).map(Number);
  const at = (pct) => {
    const customers = Math.round((reachable * pct) / 100);
    return { customers, revenue: Math.round(customers * monthly), profit: Math.round(customers * margin - fixedMonthly) };
  };
  const low = at(lo); const high = at(hi);
  const breakEven = margin > 0 ? Math.ceil(fixedMonthly / margin) : null;
  const result = margin <= 0 || high.profit <= 0 ? 'does not pay' : low.profit > 0 ? 'pays' : 'thin';
  return { monthlyPrice: Math.round(monthly * 100) / 100, marginPerCustomer: Math.round(margin * 100) / 100, marginPct: Math.round((margin / monthly) * 100), low: { conversion: lo, ...low }, high: { conversion: hi, ...high }, breakEven, result };
}

export function fromText(md) {
  const m = md.match(/```json\s+money\s*\n([\s\S]*?)```/);
  if (!m) throw new Error('No ```json money block in that file: the synthesis writes one with price, reachable, conversion and cost to serve.');
  return JSON.parse(m[1]);
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
  const args = parseArgs();
  let input;
  try {
    input = args.from ? fromText(readFileSync(String(args.from), 'utf8')) : {
      price: Number(args.price), per: args.per ?? 'month', reachable: Number(args.reachable),
      conversion: String(args.conversion ?? '1-3').split('-').map(Number), costToServe: Number(args.cost ?? 0), fixedMonthly: Number(args.fixed ?? 0),
    };
  } catch (e) { fail(e.message); }
  if (!input.price && !args.from) fail('Usage: money.mjs --from <research-synthesis.md> [--out <file>] | --price <n> --per month|year|once --reachable <n> --conversion 1-3 --cost <n> [--fixed <n>]');
  let r;
  try { r = moneyCheck(input); } catch (e) { fail(e.message); }
  const say = { pays: 'Can pay, even at the low end.', thin: 'Pays only if about as many people buy as our most hopeful guess.', 'does not pay': 'Can\'t pay as priced: the price, the cost to serve or the reachable market has to change.' }[r.result];
  const line = `${say} At ${r.low.conversion}–${r.high.conversion}% of ${input.reachable.toLocaleString('en')} reachable customers: ${r.low.customers}–${r.high.customers} customers, ${r.low.revenue}–${r.high.revenue} a month in revenue, ${r.marginPct}% kept after costs${r.breakEven !== null ? `, ${r.breakEven} customers to break even` : ''}.`;
  if (args.out) {
    writeFileSync(String(args.out), `---\ntopic: money-check\nresult: ${r.result}\ndate: ${new Date().toLocaleDateString('en-CA')}\n---\n\n# Can it pay? A rough check\n\n${line}\n\n| | Low | High |\n|---|---:|---:|\n| Conversion | ${r.low.conversion}% | ${r.high.conversion}% |\n| Customers | ${r.low.customers} | ${r.high.customers} |\n| Revenue a month | ${r.low.revenue} | ${r.high.revenue} |\n| Profit a month | ${r.low.profit} | ${r.high.profit} |\n\nPrice ${r.monthlyPrice} a month, ${r.marginPerCustomer} kept per customer after the cost to serve. These are estimates from the research${input.sources?.length ? `: ${input.sources.join('; ')}` : ''}. Prove works the money out properly.\n`, 'utf8');
  }
  console.log(JSON.stringify({ ok: true, ...r, line }, null, 1));
}
