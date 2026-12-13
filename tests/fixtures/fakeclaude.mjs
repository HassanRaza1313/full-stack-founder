// A stand-in for the Claude Code CLI, for tests: the plugin commands setup uses, writing the same settings the real one
// writes, and recording every call (FAKECLAUDE_LOG). Nothing touches the real Claude Code.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const a = process.argv.slice(2);
if (process.env.FAKECLAUDE_LOG) appendFileSync(process.env.FAKECLAUDE_LOG, `${process.cwd()} :: ${a.join(' ')}\n`);
if (a[0] === '--version') { console.log('2.9.0 (fake)'); process.exit(0); }
if (a[0] === 'plugin' && a[1] === 'list') { console.log('[]'); process.exit(0); }
const scope = a[a.indexOf('--scope') + 1];
const project = a.includes('--scope') && scope === 'project';
const file = join(process.cwd(), '.claude', 'settings.json');
const edit = (fn) => { mkdirSync(join(process.cwd(), '.claude'), { recursive: true }); const s = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}; fn(s); writeFileSync(file, `${JSON.stringify(s, null, 2)}\n`); };
if (a[0] === 'plugin' && a[1] === 'marketplace' && a[2] === 'add') {
  if (project) edit((s) => { s.extraKnownMarketplaces = { ...s.extraKnownMarketplaces, [a[3].split('/').pop()]: { source: { source: 'github', repo: a[3] } } }; });
  console.log('Marketplace added'); process.exit(0);
}
if (a[0] === 'plugin' && a[1] === 'install') {
  if (project) edit((s) => { s.enabledPlugins = { ...s.enabledPlugins, [a[2]]: true }; });
  // Like the real one, the install downloads the plugin's files into Claude Code's plugin folder (in this HOME).
  const [name, market] = a[2].split('@');
  const skill = join(process.env.HOME || process.env.USERPROFILE, '.claude', 'plugins', 'cache', market, name, '1.0.0', 'skills', name);
  mkdirSync(join(skill, 'reference'), { recursive: true }); writeFileSync(join(skill, 'SKILL.md'), `---\nname: ${name}\n---\n`);
  console.log(`Successfully installed plugin: ${a[2]} (scope: ${project ? 'project' : 'user'})`); process.exit(0);
}
process.exit(0);
