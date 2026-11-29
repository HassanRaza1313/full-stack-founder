#!/usr/bin/env node
// Domain availability for candidate names, from each registry's own RDAP service (IANA's bootstrap list), in one call.
// 404 means not registered (it may still be priced as premium at a registrar); 200 means taken.
//   node names.mjs "Rota Meals" "Prep Rota" [--tlds com,app,ai]
import { parseArgs } from './lib.mjs';

const args = parseArgs();
const tlds = String(args.tlds ?? 'com,app').split(',').map((t) => t.trim().replace(/^\./, '')).filter(Boolean);
if (!args._.length) { console.error('Usage: names.mjs "<name>" ["<name>"…] [--tlds com,app,ai]'); process.exit(1); }
const slug = (n) => n.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '');

let servers = {};
try {
  const boot = await (await fetch('https://data.iana.org/rdap/dns.json')).json();
  for (const [list, urls] of boot.services) for (const t of list) servers[t] = urls[0];
} catch (e) { console.error(`Can't reach IANA's RDAP list: ${e.message}`); process.exit(1); }

const check = async (domain, tld) => {
  const base = servers[tld];
  if (!base) return 'no RDAP';
  try {
    const r = await fetch(`${base.replace(/\/?$/, '/')}domain/${domain}`, { headers: { accept: 'application/rdap+json' } });
    return r.status === 404 ? 'free' : r.status === 200 ? 'taken' : `unknown (${r.status})`;
  } catch { return 'unknown (no answer)'; }
};

const rows = [];
for (const name of args._) {
  const s = slug(name);
  const row = { name, slug: s };
  for (const t of tlds) row[t] = await check(`${s}.${t}`, t);
  rows.push(row);
}
console.log(JSON.stringify({ checked: new Date().toISOString().slice(0, 10), tlds, rows, note: 'free = not registered; a registrar may still charge a premium price' }, null, 1));
