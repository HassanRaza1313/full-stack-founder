#!/usr/bin/env node
// What's already there, before any agent runs: code, tests, README, documents, deploy config, a live address, research
// and the verdict, and each stage marked done, partial or missing. Offline, no tokens, the same answer every time.
// Usage: node inventory.mjs [--dir <code or notes folder>]... [--idea <slug> | --knowledge <folder>]
//   -> JSON { sources: [...], knowledge, found: {...}, stages: { capture, check, prove, build, verify, live }, next }
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';
import { parseArgs, productDir, workspaceDir } from './lib.mjs';

const argv = process.argv.slice(2);
const dirs = argv.flatMap((a, i) => (a === '--dir' && argv[i + 1] ? [resolve(argv[i + 1])] : []));
const args = parseArgs();
const read = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
const skip = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'out', '.venv', 'venv', '__pycache__', '.turbo', 'coverage', '.artifacts', 'target', '.studio']);

// Every file under a folder, bounded so a huge folder stays quick.
function walk(root, limit = 5000) {
  const files = [];
  const stack = [root];
  while (stack.length && files.length < limit) {
    const d = stack.pop();
    let entries; try { entries = readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (e.name.startsWith('.') && !['.github', '.env.example'].includes(e.name)) continue;
      if (e.isDirectory()) { if (!skip.has(e.name)) stack.push(join(d, e.name)); } else files.push(relative(root, join(d, e.name)).replace(/\\/g, '/'));
    }
  }
  return files;
}

const codeExt = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.go', '.rs', '.rb', '.php', '.java', '.kt', '.swift', '.dart', '.cs', '.vue', '.svelte']);
const docExt = new Set(['.md', '.txt', '.docx', '.doc', '.pdf', '.rtf', '.odt', '.pages']);
const manifests = ['package.json', 'pyproject.toml', 'requirements.txt', 'go.mod', 'Cargo.toml', 'Gemfile', 'composer.json', 'pubspec.yaml'];
const deployFiles = ['vercel.json', 'netlify.toml', 'wrangler.toml', 'wrangler.jsonc', 'wrangler.json', 'fly.toml', 'render.yaml', 'Dockerfile', 'docker-compose.yml', 'app.yaml', 'Procfile', 'railway.json'];
const urlRe = /https?:\/\/[^\s)"'<>]+\.(?:vercel\.app|netlify\.app|workers\.dev|pages\.dev|fly\.dev|onrender\.com|railway\.app|herokuapp\.com)[^\s)"'<>]*/i;

const sources = dirs.filter((d) => existsSync(d)).map((d) => {
  const files = walk(d);
  const code = files.filter((f) => codeExt.has(extname(f).toLowerCase()) && !/(^|\/)(test|tests|__tests__|spec)\//.test(f) && !/\.(test|spec)\./.test(f));
  const tests = files.filter((f) => /(^|\/)(test|tests|__tests__|e2e)\//.test(f) || /\.(test|spec)\.[a-z]+$/.test(f) || /(^|\/)test_[^/]+\.py$/.test(f));
  const docs = files.filter((f) => docExt.has(extname(f).toLowerCase()) && !/^(README|CHANGELOG|LICENSE|CLAUDE)/i.test(basename(f)) && !f.startsWith('product/'));
  const readme = files.find((f) => /^readme(\.md)?$/i.test(f));
  const pkg = (() => { try { return JSON.parse(read(join(d, 'package.json'))); } catch { return null; } })();
  const live = [read(join(d, readme ?? '')), pkg?.homepage ?? ''].map((t) => t.match(urlRe)?.[0]).find(Boolean) ?? null;
  return {
    dir: d,
    git: existsSync(join(d, '.git')),
    manifests: manifests.filter((m) => files.includes(m)),
    code: code.length,
    tests: tests.length,
    readme: readme ?? null,
    documents: docs.length,
    documentList: docs.slice(0, 15),
    deploy: [...deployFiles.filter((f) => files.includes(f)), ...files.filter((f) => f.startsWith('.github/workflows/'))],
    live,
    todos: code.slice(0, 400).reduce((n, f) => n + (read(join(d, f)).match(/\b(TODO|FIXME)\b/g)?.length ?? 0), 0),
  };
});

// The knowledge: an idea's folder in the workspace, a knowledge folder given outright, or the first code folder's.
const ws = workspaceDir({ required: false });
let k = args.knowledge ? resolve(args.knowledge) : args.idea && ws ? join(ws, 'ideas', args.idea) : null;
if (!k && dirs[0]) { const p = productDir(dirs[0]); if (existsSync(p)) k = p; }
const K = (...p) => (k ? join(k, ...p) : '');
const has = (...p) => Boolean(k) && existsSync(K(...p));
const list = (...p) => (has(...p) && statSync(K(...p)).isDirectory() ? readdirSync(K(...p)).filter((f) => !f.startsWith('.')) : []);
const header = (f) => Object.fromEntries((read(f).split(/^---$/m)[1] ?? '').split(/\r?\n/).map((l) => l.match(/^([a-z_]+):\s*(.+?)\s*(#.*)?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const verdict = has('verdict.md') ? header(K('verdict.md')) : null;
const briefText = has('00-intake', 'brief.md') ? read(K('00-intake', 'brief.md')) : '';
const state = has('STATE.md') ? read(K('STATE.md')) : '';
const qa = list('audits').filter((f) => /^qa-\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort().pop() ?? null;
const demo = state.match(/^demo_url:\s*(\S+)/m)?.[1] ?? state.match(/demo (https?:\/\/\S+)/)?.[1] ?? null;

const found = {
  brief: briefText ? (/confirmed:\s*\d{4}-\d{2}-\d{2}/.test(briefText) ? 'confirmed' : 'draft') : null,
  research: list('01-discovery', 'raw').length + list('research').length,
  verdict: verdict ? { stage: verdict.stage ?? null, light: verdict.light ?? null, score: verdict.score ?? null, date: verdict.date ?? null } : null,
  planVsCode: has('00-intake', 'plan-vs-code.md'),
  features: list('features').length,
  qa,
  // Before 0.7 a quick read wrote iterations/v<n>/scorecard.md (out of 40) instead of verdict.md.
  oldScorecard: list('iterations').some((v) => has('iterations', v, 'scorecard.md')),
  live: demo ?? sources.map((s) => s.live).find(Boolean) ?? null,
};

const anyCode = sources.some((s) => s.code > 0);
const anyTests = sources.some((s) => s.tests > 0);
const anyDocs = sources.some((s) => s.documents > 0);
const mark = (done, partial) => (done ? 'done' : partial ? 'partial' : 'missing');
const stages = {
  capture: mark(found.brief === 'confirmed', Boolean(found.brief) || anyDocs || anyCode),
  check: mark(Boolean(verdict), found.research > 0 || found.oldScorecard),
  prove: mark(verdict?.stage === 'proven', verdict?.stage === 'checked' && found.research > 4),
  build: mark(anyCode && anyTests && found.features > 0, anyCode),
  verify: mark(Boolean(qa), anyTests),
  live: mark(Boolean(found.live), sources.some((s) => s.deploy.length > 0)),
};
const order = ['capture', 'check', 'prove', 'build', 'verify', 'live'];
const next = order.find((s) => stages[s] !== 'done') ?? null;

console.log(JSON.stringify({ sources, knowledge: k && existsSync(k) ? k : null, found, stages, next }, null, 1));
