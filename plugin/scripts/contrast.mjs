#!/usr/bin/env node
// WCAG 2.2 contrast for colour pairs, in one call, so a design agent never writes its own checker.
//   node contrast.mjs "#1a1a1a on #fffbe6" "#666 on #fff:large" [...]
// ":large" marks large text (18pt, or 14pt bold) and non-text parts, which need 3:1 instead of 4.5:1.
const pairs = process.argv.slice(2);
if (!pairs.length) { console.error('Usage: contrast.mjs "<text hex> on <background hex>[:large]" [...more pairs]'); process.exit(1); }

function rgb(hex) {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}
const lum = (c) => { const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

const results = pairs.map((p) => {
  const large = /:large$/i.test(p.trim());
  const [fg, bg] = p.replace(/:large$/i, '').split(/\s+on\s+/i);
  const a = fg && rgb(fg); const b = bg && rgb(bg);
  if (!a || !b) return { pair: p, error: 'write it as "#rrggbb on #rrggbb"' };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  const ratio = Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  const need = large ? 3 : 4.5;
  return { pair: p, ratio, need, aa: ratio >= need };
});
const failing = results.filter((r) => r.error || !r.aa).map((r) => r.pair);
console.log(JSON.stringify({ ok: failing.length === 0, failing, results }, null, 1));
process.exit(failing.length ? 1 : 0);
