#!/usr/bin/env node
// PostToolUse hook for Edit and Write in product repos: formats the file with the repo's own formatter (Biome or
// Prettier, if installed) and stops garbled characters the moment they're written, so no turn is spent on either.
// Silent outside product repos and for files it doesn't handle.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { productDir } from '../lib.mjs';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
const given = input.tool_input?.file_path;
if (!given || !existsSync(given)) process.exit(0);
// Real paths on both sides: temp folders have two spellings on macOS (/var, /private/var) and Windows (short names).
const file = realpathSync.native(given);
const found = spawnSync('git', ['-C', dirname(file), 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout?.trim();
const top = found && realpathSync.native(found);
if (!top || !existsSync(join(productDir(top), 'services.json'))) process.exit(0);
if (!/\.(tsx?|jsx?|mjs|cjs|css|html|mdx?|json|ya?ml|py|sql|txt|svelte|vue)$/i.test(file)) process.exit(0);

// Formatting first, so the garbled check sees the final text.
const bin = (name) => [join(top, 'node_modules', '.bin', process.platform === 'win32' ? `${name}.cmd` : name)].find(existsSync);
if (/\.(tsx?|jsx?|mjs|cjs|css|json)$/i.test(file)) {
  const biome = bin('biome'); const prettier = bin('prettier');
  if (biome && existsSync(join(top, 'biome.json'))) spawnSync(`"${biome}" format --write "${file}"`, { cwd: top, shell: true, stdio: 'ignore', timeout: 15000 });
  else if (prettier) spawnSync(`"${prettier}" --write "${file}"`, { cwd: top, shell: true, stdio: 'ignore', timeout: 15000 });
}

const bad = /â€[\u0080-™]|Ã[\u0080-¿]|Â[ -¿]/;
const hits = readFileSync(file, 'utf8').split(/\r?\n/).map((l, i) => [i + 1, l]).filter(([, l]) => bad.test(l));
if (hits.length) {
  console.error(`Garbled characters in ${relative(top, file)} (UTF-8 saved in the old Windows encoding), line${hits.length > 1 ? 's' : ''} ${hits.slice(0, 5).map(([n]) => n).join(', ')}. Rewrite them with the Edit tool: for example "â€“" should be "–".`);
  process.exit(2);
}
