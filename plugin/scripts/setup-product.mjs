// Creates a product repo from the studio template: scaffold, overlay, install, first commit, and (unless --local) the
// GitHub repo, labels, media folders, the move of the idea's knowledge files, and the idea issue's metadata.
// Usage: node setup-product.mjs --slug meal-planner --name "Meal Planner" [--stack template|custom] [--local] [--out <folder>] [--skip-install]
//        --no-repo: no GitHub repo yet (everything else as usual); later, --publish (same --slug and --name) creates it.
// --stack custom (or an idea whose 04-product/architecture.md says `stack: custom`) skips the web template's code and
// keeps only the studio's habits (docs, CI checks, product/ knowledge); the architect then scaffolds the chosen stack.
// --uses db,auth,... (or the architecture's `parts:` line) keeps only those parts of the template (trim-template.mjs); without
// either, every part stays.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir, uptime } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { architectureOf } from './handoffs.mjs';
import { ownAddresses } from './ports.mjs';
import { addProductPlugins, AUDITS_IGNORE, CLAUDE_IGNORE, fail, kebab, loadConfig, parseArgs, run, step, workspaceDir } from './lib.mjs';
import { PARTS, resolveUses, trim } from './trim-template.mjs';

const pluginRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = parseArgs();
const { slug, name } = args;
if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || !name) fail('Usage: setup-product.mjs --slug <kebab-case> --name "<Product Name>" [--no-repo | --publish] [--local] [--out <folder>] [--skip-install]');

const local = Boolean(args.local);
const NO_REPO = 'not on GitHub yet';
const studio = local ? workspaceDir({ required: false }) : workspaceDir();
const config = loadConfig(studio);
// The GitHub owner: the config's, else the workspace repo's owner, else whoever gh is signed in as.
const owner = config.githubOwner || config.studioRepo?.split('/')[0]
  || (local ? '' : run('gh', ['api', 'user', '--jq', '.login'], { capture: true, allowFail: true }).out);
const parent = args.out ?? config.productsDir;
if (!parent) fail('No products folder. Say "set everything up", or pass --out <folder>.');
// A name in another script (日本) has nothing for a folder name: the slug stands in. Until 0.12.0 accented letters were
// dropped (Émile was mile): --publish still finds a product set up that way.
const before013 = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const newName = kebab(name) || slug;
const repoName = args.publish && before013 && !existsSync(join(resolve(parent), newName)) && existsSync(join(resolve(parent), before013)) ? before013 : newName;
const target = join(resolve(parent), repoName);
const template = join(pluginRoot, 'templates', 'product');
const mediaFolder = config.driveRoot ? join(config.driveRoot, name) : '';
const ideaFolder = studio ? join(studio, 'ideas', slug) : '';
// --publish: a product set up with --no-repo gets its private GitHub repo now ("back it up to GitHub").
const UPLOADING = join(target, '.git', 'founder-uploading'); // there while a product is on its way to GitHub; never committed
if (args.publish) {
  if (!owner) fail('No GitHub account found: sign in with "gh auth login", or say "set everything up".');
  if (!existsSync(join(target, '.git'))) fail(`${target} isn't a product set up on this computer.`);
  // Set up but not finished going up (the connection dropped): carry on from there. Otherwise a remote means it's done.
  const firstTime = existsSync(UPLOADING) && readFileSync(UPLOADING, 'utf8') === 'setup';
  if (!existsSync(UPLOADING) && run('git', ['remote', 'get-url', 'origin'], { cwd: target, capture: true, allowFail: true }).out) fail(`${name} is already on GitHub.`);
  scanFirst();
  // STATE.md's repo link, now that there is one, committed so the push carries it.
  const stateFile = join(target, 'product', 'STATE.md');
  if (existsSync(stateFile)) {
    const before = readFileSync(stateFile, 'utf8');
    const after = before.replace(`links: repo ${NO_REPO}`, `links: repo https://github.com/${owner}/${repoName}`);
    if (after !== before) {
      writeFileSync(stateFile, after, 'utf8');
      run('git', ['add', 'product/STATE.md'], { cwd: target });
      run('git', ['commit', '-q', '-m', 'STATE: the GitHub repo link'], { cwd: target });
    }
  }
  goOnGitHub(firstTime);
  console.log(`\nBacked up ${name} to the private repo https://github.com/${owner}/${repoName}`);
  process.exit(0);
}
// A setup cut off half-way (closed, power cut) left its mark, holding its process id: that folder is kept beside, and
// this run starts over. A folder without the mark is someone's: never touched.
const MARK = '.setup-unfinished';
if (existsSync(join(target, MARK))) {
  const pid = Number(readFileSync(join(target, MARK), 'utf8'));
  let running = false;
  try { if (pid > 0) { process.kill(pid, 0); running = true; } } catch (e) { running = e.code === 'EPERM'; }
  // Written before this computer last started: that process is long gone, whoever has its number now.
  if (statSync(join(target, MARK)).mtimeMs < Date.now() - uptime() * 1000) running = false;
  if (running) fail(`${name} is still being set up in ${target}. Wait for it to finish.`);
  const aside = `${target}-unfinished-${Date.now()}`;
  try { renameSync(target, aside); } catch { fail(`The last setup of ${name} stopped half-way, and its folder is in use: ${target}. Close what has it open, then try again.`); }
  console.log(`The last setup of ${name} stopped half-way. Starting over; the half-made folder is kept as ${aside}.`);
}
if (existsSync(target)) fail(`${target} already exists. Pick another name or remove it first.`);
// --no-repo: everything on this computer for now; the research is copied (the workspace keeps it, backed up) until --publish.
const noRepo = Boolean(args['no-repo']);
if (!local && !owner) fail('No GitHub account found: sign in with "gh auth login", or say "set everything up".');
const architectureFile = ideaFolder && join(ideaFolder, '04-product', 'architecture.md');
const planned = architectureOf(architectureFile && existsSync(architectureFile) ? readFileSync(architectureFile, 'utf8') : '');
const stack = args.stack ?? (planned.stack || 'template');
if (!['template', 'custom'].includes(stack)) fail('--stack must be template or custom');
const custom = stack === 'custom';
// Which parts of the template the product uses: --uses, else the architecture's `parts:` line, else all of them.
const usesList = String(args.uses ?? planned.parts?.join(',') ?? Object.keys(PARTS).join(',')).split(',').map((p) => p.trim().toLowerCase()).filter(Boolean);
try { resolveUses(usesList); } catch (e) { fail(e.message); }
// The web template's own code and config: left out of a custom stack, which the architect scaffolds from architecture.md.
const WEB_ONLY = new Set(['apps', '.biome', 'packages', 'supabase', 'package.json', 'pnpm-workspace.yaml', 'turbo.json', 'tsconfig.base.json',
  '.env.example', 'docs/adr', '.github/workflows/ci.yml', '.github/workflows/backup.yml', '.github/dependabot.yml']);

const inTarget = (cmd, a) => run(cmd, a, { cwd: target });
// At least 7 days old when you bump it: new products refuse younger packages (pnpm-workspace.yaml's minimumReleaseAge).
const NEXT_VERSION = '16.5.0';
// Installs reuse packages already on this computer (pnpm's store) before downloading: the second product sets up fast.
const add = (...a) => inTarget('pnpm', [...a, '--prefer-offline']);
const writeUtf8 = (p, text) => writeFileSync(p, text, 'utf8');

// --- Scaffold -----------------------------------------------------------------
step(`Scaffolding ${target}${custom ? ' (custom stack: the studio files only)' : ''}`);
mkdirSync(target, { recursive: true });
writeFileSync(join(target, MARK), String(process.pid));
if (!custom) {
  mkdirSync(join(target, 'apps'), { recursive: true }); // create-next-app needs an existing, writable parent
  // A pinned version: npx reuses its cache instead of fetching "latest" every time, and every product starts on the
  // version the template was tested with. Bump it with the template.
  inTarget('npx', ['-y', `create-next-app@${NEXT_VERSION}`, 'apps/web', '--ts', '--tailwind', '--biome', '--app', '--use-pnpm',
    '--skip-install', '--disable-git', '--yes', '--no-agent-feedback', '--import-alias', '@/*']);
  // One Biome config and one workspace file, at the root.
  for (const f of ['apps/web/biome.json', 'apps/web/pnpm-workspace.yaml']) rmSync(join(target, f), { force: true });
}

step('Applying the studio template');
const replacements = {
  '{{NAME}}': name, '{{SLUG}}': slug, '{{OWNER}}': owner ?? 'you', '{{REPO}}': `${owner ?? 'you'}/${repoName}`,
  // No repo yet (--no-repo, or --local for tests): never a link to a repo that doesn't exist; --publish writes it.
  '{{REPO_URL}}': local || noRepo ? NO_REPO : `https://github.com/${owner}/${repoName}`,
  '{{OWNER_NAME}}': run('git', ['config', 'user.name'], { capture: true, allowFail: true }).out || owner || name,
  '{{YEAR}}': String(new Date().getFullYear()), '{{DATE}}': new Date().toISOString().slice(0, 10), '{{DRIVE}}': mediaFolder || 'not set',
};
function overlay(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const src = join(dir, e.name);
    const rel = relative(template, src).replace(/\\/g, '/');
    if (custom && WEB_ONLY.has(rel)) continue;
    const dest = join(target, rel);
    if (e.isDirectory()) { mkdirSync(dest, { recursive: true }); overlay(src); continue; }
    // LF on disk too: a Windows checkout of the plugin has CRLF, which Biome rejects (.gitattributes keeps it LF after).
    let text = readFileSync(src, 'utf8').replace(/\r\n/g, '\n');
    for (const [k, v] of Object.entries(replacements)) text = text.split(k).join(v);
    writeUtf8(dest, text);
  }
}
overlay(template);
if (!custom) {
  // create-next-app's placeholder title and description become the product's own, for search results and link previews.
  const layout = join(target, 'apps', 'web', 'app', 'layout.tsx');
  const meta = /export const metadata: Metadata = \{[\s\S]*?\n\};/;
  if (existsSync(layout) && meta.test(readFileSync(layout, 'utf8'))) {
    // The import goes just before the stylesheet's (the last import), so the linter's import order still holds.
    let text = readFileSync(layout, 'utf8');
    text = /^import "\.\/globals\.css";/m.test(text)
      ? text.replace(/^import "\.\/globals\.css";/m, 'import { site } from "@/lib/site";\nimport "./globals.css";')
      : `import { site } from "@/lib/site";\n${text}`;
    const filled = ['export const metadata: Metadata = {', '  metadataBase: new URL(site.url),',
      '  title: { default: site.name, template: `%s · ${site.name}` },', '  description: site.description || undefined,',
      '  openGraph: { siteName: site.name, type: "website" },', '};'].join('\n');
    writeUtf8(layout, text.replace(meta, () => filled));
  } else console.warn('The page layout has no metadata block to fill: set the title and description in apps/web/app/layout.tsx.');
  const t = trim(target, usesList);
  step(t.dropped.length ? `Leaving out what it doesn't use: ${t.dropped.map((p) => PARTS[p]).join('; ')}` : 'Keeping every part of the template');
}
const usesDb = custom || usesList.includes('db');
if (custom) {
  writeUtf8(join(target, 'product', 'services.json'), `${JSON.stringify({
    $comment: 'Filled from product/discovery/04-product/architecture.md when the stack is scaffolded: services to run while working, and the commands verify uses (install, dev, url, check, typecheck, test, build, audit, seed).',
    services: [], commands: {}, paths: {},
  }, null, 2)}\n`);
}

if (!custom) {
step('Wiring the workspace');
inTarget('npm', ['pkg', 'set', `packageManager=pnpm@${run('pnpm', ['-v'], { capture: true }).out}`]);
run('npm', ['pkg', 'delete', 'scripts.lint', 'scripts.format'], { cwd: join(target, 'apps/web') });
run('npm', ['pkg', 'set', 'scripts.typecheck=next typegen && tsc --noEmit', 'scripts.test=vitest run --passWithNoTests'], { cwd: join(target, 'apps/web') });

if (!args['skip-install']) {
  step('Installing dependencies');
  add('add', '-w', '-D', 'turbo', '@biomejs/biome', 'typescript', 'vitest', ...(usesDb ? ['supabase'] : []));
  add('--filter', '@repo/shared', 'add', 'zod');
  add('--filter', '@repo/shared', 'add', '-D', 'typescript', 'vitest', '@types/node');
  add('--filter', 'web', 'add', '@repo/shared@workspace:*');
  // The browser tests' tools come with the product, so no ticket installs them mid-build.
  add('--filter', 'web', 'add', '-D', 'vitest', '@playwright/test', '@axe-core/playwright');
  run('npm', ['pkg', 'set', 'scripts.test:e2e=playwright test'], { cwd: join(target, 'apps/web') });
  step('Getting the test browser (once per computer)');
  const browser = run('pnpm', ['--filter', 'web', 'exec', 'playwright', 'install', 'chromium'], { cwd: target, capture: true, allowFail: true });
  if (browser.code !== 0) console.warn('The test browser didn\'t download. Browser tests will use Edge or Chrome if installed (PW_CHANNEL=msedge or chrome).');

  step(usesDb ? 'Configuring Biome and Supabase' : 'Configuring Biome');
  inTarget('pnpm', ['exec', 'biome', 'init']);
  const biomePath = join(target, 'biome.json');
  const biome = JSON.parse(readFileSync(biomePath, 'utf8'));
  biome.vcs = { enabled: true, clientKind: 'git', useIgnoreFile: true };
  biome.css = { parser: { tailwindDirectives: true } };
  // Claude Code's own folder isn't the product's code: it rewrites .claude/settings.json in its own format.
  biome.files = { ...biome.files, includes: ['**', CLAUDE_IGNORE, AUDITS_IGNORE] };
  // Quality in rules, not in reviews: what a review would otherwise keep finding fails the lint on write.
  // Our rules, each a GritQL file in .biome/ (raw colours, outside services, settings, effects, type casts).
  biome.plugins = readdirSync(join(target, '.biome')).filter((f) => f.endsWith('.grit')).sort().map((f) => `./.biome/${f}`);
  biome.linter = { enabled: true, rules: {
    recommended: true,
    suspicious: { noExplicitAny: 'error', noConsole: { level: 'error', options: { allow: ['error', 'warn', 'info'] } } },
    style: { noNonNullAssertion: 'error' },
    correctness: { noUnusedImports: 'error', noUnusedVariables: 'error' },
    complexity: { noExcessiveCognitiveComplexity: { level: 'error', options: { maxAllowedComplexity: 20 } } },
  } };
  writeUtf8(biomePath, `${JSON.stringify(biome, null, 2)}\n`);
  if (usesDb) inTarget('pnpm', ['exec', 'supabase', 'init', '--force']);
  inTarget('pnpm', ['exec', 'biome', 'check', '--write', '.']);
}
// Its own addresses on this computer, so it can be open and built next to the founder's other products.
ownAddresses(target, [config.productsDir]);
}

// --- The idea's knowledge moves into the repo (skipped with --local) ---------------
if (!local && ideaFolder && existsSync(ideaFolder)) {
  step('Moving the idea\'s research into the repo');
  // Department folders keep their names; startup-design's numbered folders and loose files go under discovery/.
  const departments = new Set(['discovery', 'iterations', 'features', 'research', 'finance', 'design', 'audits', 'marketing', 'showcase', 'sales', 'listen', 'decisions', 'enablement']);
  for (const e of readdirSync(ideaFolder)) {
    if (e === 'INDEX.md' || e === 'MOVED.md') continue;
    const src = join(ideaFolder, e);
    const dest = e === 'runs.md' || e === 'plan.md' ? join(target, 'product', e)
      : statSync(src).isDirectory() && departments.has(e) ? join(target, 'product', e)
      : join(target, 'product', 'discovery', e);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(src, dest, { recursive: true });
    rmSync(join(dest, '.gitkeep'), { force: true });
  }
}
// How it's built becomes the first decision record for a custom stack (the template brings its own).
const movedArchitecture = join(target, 'product', 'discovery', '04-product', 'architecture.md');
const architectureSource = existsSync(movedArchitecture) ? movedArchitecture : architectureFile && existsSync(architectureFile) ? architectureFile : '';
if (custom && architectureSource) {
  mkdirSync(join(target, 'docs', 'adr'), { recursive: true });
  writeUtf8(join(target, 'docs', 'adr', '0001-architecture.md'), readFileSync(architectureSource, 'utf8'));
}
run('node', [join(pluginRoot, 'scripts', 'index.mjs'), target]);

// Impeccable (design) for this product only, in its own settings, so it's part of the first commit.
step('Adding the design tool (Impeccable) to this product');
const plugins = addProductPlugins(target);
if (!plugins.ok) console.warn(`Note: the design tool wasn't added (${plugins.why ?? 'unknown'}). The design step adds it before it's needed.`);

step('First commit');
inTarget('git', ['init', '-q', '-b', 'main']);
inTarget('git', ['add', '-A', '--', '.', `:!${MARK}`]);
inTarget('git', ['commit', '-q', '-m', custom ? `Set up ${name} with the studio files (custom stack)` : `Scaffold ${name} from the studio template`]);
rmSync(join(target, MARK), { force: true });

if (!local) {
  if (noRepo) {
    mediaFolders();
    // A product not on GitHub yet is `local:` (its folder name), as adopt records a folder with no repo.
    updateIssue({ local: repoName, knowledge: 'repo', drive: mediaFolder ? name : '', next: 'say: spec it' });
  } else goOnGitHub(true);
}

console.log(`\nCreated ${target}${noRepo ? ' (on this computer only: say "back it up to GitHub" to keep a private copy)' : ''}${custom ? ' (custom stack: scaffold it from docs/adr/0001-architecture.md next)' : ''}`);

/** No upload without the check for passwords and keys: the research brought in was never scanned before. */
function scanFirst() {
  const leaks = run('gitleaks', ['detect', '--source', target, '--no-banner', '--exit-code', '3'], { capture: true, allowFail: true });
  const safe = `${name} is safe on this computer, in ${target}. Then run this again with --publish.`;
  if (leaks.code === 3) fail(`gitleaks found what look like secrets in the code. Nothing was pushed. Move them to .env (ignored) first. ${safe}`);
  if (leaks.code !== 0) fail(`The check for passwords and keys (gitleaks) couldn't run, so nothing was pushed. If it isn't installed, offer to install it (requirements.json, "gitleaks"). ${safe}`);
}

/** The product goes to its private GitHub repo, then what follows from that. Cut off anywhere, --publish does it again:
 *  each step can be repeated, and the mark goes only at the end. `firstTime`: part of setup, so the media folder and next step too. */
function goOnGitHub(firstTime) {
  writeFileSync(UPLOADING, firstTime ? 'setup' : 'publish');
  if (firstTime && !args.publish) scanFirst();
  step(`Creating the private GitHub repo ${owner}/${repoName}`);
  // run() with cwd, not inTarget: --publish calls this before inTarget is defined.
  if (run('git', ['remote', 'get-url', 'origin'], { cwd: target, capture: true, allowFail: true }).out) run('git', ['push', '-u', 'origin', 'HEAD'], { cwd: target });
  else run('gh', ['repo', 'create', `${owner}/${repoName}`, '--private', '--source', '.', '--remote', 'origin', '--push'], { cwd: target });
  for (const l of JSON.parse(readFileSync(join(pluginRoot, 'templates', 'labels-product.json'), 'utf8'))) {
    run('gh', ['label', 'create', l.name, '--repo', `${owner}/${repoName}`, '--color', l.color, '--description', l.description, '--force'], { cwd: target });
  }
  // Only now is the research safe in the repo and on GitHub: the workspace copy gives way to a pointer.
  if (ideaFolder && existsSync(ideaFolder)) {
    for (const e of readdirSync(ideaFolder)) if (e !== 'INDEX.md' && e !== 'MOVED.md') rmSync(join(ideaFolder, e), { recursive: true, force: true });
    writeFileSync(join(ideaFolder, 'MOVED.md'), `# Moved\n\nThis idea's research now lives in https://github.com/${owner}/${repoName} under product/.\n`, 'utf8');
  }
  if (firstTime) mediaFolders();
  updateIssue({ repo: `${owner}/${repoName}`, ...(firstTime ? { drive: mediaFolder ? name : '', next: 'say: spec it' } : {}) }, ['local']);
  rmSync(UPLOADING, { force: true });
}

function mediaFolders() {
  if (!mediaFolder) return;
  step(`Setting up the media folder ${mediaFolder}`);
  const ideaMedia = join(config.driveRoot, '_Ideas', slug);
  if (existsSync(ideaMedia) && !existsSync(mediaFolder)) {
    cpSync(ideaMedia, mediaFolder, { recursive: true });
    rmSync(ideaMedia, { recursive: true, force: true });
  }
  for (const sub of ['Finance', 'Research', 'Brand', 'Marketing', 'Sales', 'Shared']) mkdirSync(join(mediaFolder, sub), { recursive: true });
}

// The idea issue's metadata block: set these values, drop the keys named. Only machine-independent values: each computer
// finds the repo under its own productsDir and the media under its own driveRoot.
function updateIssue(values, drop = []) {
  step('Updating the idea issue');
  const issues = JSON.parse(run('gh', ['issue', 'list', '--repo', config.studioRepo, '--label', 'type:idea', '--state', 'all', '--limit', '200', '--json', 'number,body,labels'], { capture: true }).out);
  const issue = issues.find((i) => new RegExp(`^slug:\\s*${slug}\\s*$`, 'm').test(i.body));
  if (!issue) { console.warn(`No idea issue with slug '${slug}' in ${config.studioRepo}; metadata not updated.`); return; }
  let body = issue.body;
  for (const k of drop) body = body.replace(new RegExp(`^${k}:.*\\r?\\n`, 'm'), '');
  for (const [k, v] of Object.entries({ ...values, updated: new Date().toLocaleDateString('en-CA') })) {
    const re = new RegExp(`^${k}:.*$`, 'm');
    body = re.test(body) ? body.replace(re, `${k}: ${v}`) : body.replace(/^-->/m, `${k}: ${v}\n-->`);
  }
  const bodyFile = join(tmpdir(), `studio-issue-${issue.number}-${process.pid}.md`);
  writeFileSync(bodyFile, body, 'utf8');
  // The stage label stays as it is: spec sets status:specced and build sets status:building, in that order.
  run('gh', ['issue', 'edit', String(issue.number), '--repo', config.studioRepo, '--body-file', bodyFile]);
  rmSync(bodyFile, { force: true });
}
