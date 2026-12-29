// Records a product's core flow on demo data, for videos and screenshots, with Playwright CLI. Works for any stack:
// start the app first (`commands.dev` in services.json, seeded with `commands.seed` if it has one).
// Usage: node demo-walkthrough.mjs --steps <demo-steps.json> [--url <base url>] [--width 1920] [--height 1080] [--out recordings] [--loop]
//   demo-steps.json is a list of steps, each the arguments to one playwright-cli command, for example
//   [["click", "<ref>"], ["fill", "<ref>", "hello"], ["screenshot", "--filename=recordings/01-home.png"]].
//   /founder:market video writes it to the knowledge folder; the URL defaults to `commands.url` there.
// --loop: a self-playing demo for a landing page's hero or a launch post. A visible cursor glides to each thing before
//   it's clicked or filled (a recording shows no real cursor), at 1280×800 unless sized; then loop.mp4 (with ffmpeg)
//   and loop.html, the snippet to embed: muted, looping, inline, and a still frame for people who prefer less motion.
// Output goes to --out (keep it out of git); /founder:market moves the files to the product's media folder.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fail, parseArgs } from './lib.mjs';

const args = parseArgs();
if (!args.steps || !existsSync(args.steps)) fail('Usage: demo-walkthrough.mjs --steps <demo-steps.json> [--url <base url>] [--width 1920] [--height 1080] [--out recordings] [--loop]');
const steps = JSON.parse(readFileSync(args.steps, 'utf8'));
if (!Array.isArray(steps) || !steps.every(Array.isArray)) fail('demo-steps.json must be a list of steps, each a list of playwright-cli arguments.');
const services = join(dirname(args.steps), 'services.json');
const url = args.url ?? (existsSync(services) ? JSON.parse(readFileSync(services, 'utf8')).commands?.url : null) ?? 'http://localhost:3000';
const loop = Boolean(args.loop);
const [width, height, out] = [args.width ?? (loop ? '1280' : '1920'), args.height ?? (loop ? '800' : '1080'), args.out ?? 'recordings'];
const cli = process.env.FOUNDER_PLAYWRIGHT || 'playwright-cli';

// On Windows playwright-cli is a .cmd, so it goes through the shell: each argument with spaces or symbols is quoted
// (the cursor script has no double quotes of its own).
const pw = (...a) => {
  const q = (x) => (/[\s"'(){}<>|&;=,]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x);
  const r = spawnSync(`${cli} ${a.map(q).join(' ')}`, { stdio: 'inherit', shell: true });
  if (r.status !== 0) throw new Error(`playwright-cli ${a[0]} failed`);
};
const opens = (...a) => { try { pw('open', ...a, url); return true; } catch { return false; } };
// The ghost cursor: made if the page doesn't have it yet (a new page loses it), starting where it last was, then glided
// to the target's centre in 0.6 s.
const GLIDE = "el => { const r = el.getBoundingClientRect(); let c = document.getElementById('founder-cursor'); "
  + "if (!c) { c = document.createElement('div'); c.id = 'founder-cursor'; const p = JSON.parse(sessionStorage.getItem('founder-cursor') || '[40,40]'); "
  + "c.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;width:22px;height:22px;border-radius:50%;background:rgba(20,20,20,.55);border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.3);left:0;top:0;transition:transform .6s cubic-bezier(.2,.8,.2,1)'; "
  + "c.style.transform = 'translate(' + p[0] + 'px,' + p[1] + 'px)'; document.body.appendChild(c); c.getBoundingClientRect(); } "
  + "const x = r.left + r.width / 2 - 11, y = r.top + r.height / 2 - 11; c.style.transform = 'translate(' + x + 'px,' + y + 'px)'; "
  + "sessionStorage.setItem('founder-cursor', JSON.stringify([x, y])); return new Promise((ok) => setTimeout(ok, 700)); }";
const POINTED = new Set(['click', 'dblclick', 'fill', 'hover', 'check', 'uncheck', 'select']);

mkdirSync(out, { recursive: true });
const video = join(out, `${loop ? 'loop' : 'walkthrough'}-${width}x${height}.webm`);
if (!opens() && !opens('--browser', 'msedge')) fail('No browser would start (Chrome or Edge).');
pw('resize', width, height);
// Without a size the recorder shrinks the picture to fit 800×800: a full-size page came out as a blurry 800×450.
pw('video-start', video, `--size=${width}x${height}`);
try {
  for (const s of steps) {
    if (loop && POINTED.has(s[0]) && s[1]) pw('eval', GLIDE, s[1]);
    pw(...s);
  }
  if (loop) pw('screenshot', `--filename=${join(out, 'loop-still.png')}`);
} finally {
  pw('video-stop');
  pw('close');
}
if (loop) {
  // MP4 (H.264) plays everywhere, Safari included; without ffmpeg the WebM is used.
  const ffmpeg = process.env.FOUNDER_FFMPEG || 'ffmpeg';
  const mp4 = ffmpeg !== 'none' && spawnSync(`${ffmpeg} -y -loglevel error -i "${video}" -an -c:v libx264 -pix_fmt yuv420p -movflags +faststart -crf 26 "${join(out, 'loop.mp4')}"`, { shell: true }).status === 0;
  const file = mp4 ? 'loop.mp4' : video.split(/[\\/]/).pop();
  writeFileSync(join(out, 'loop.html'), `<!-- The product demo, playing by itself. Put the files next to the page (public/ in Next.js) and fix the paths. -->
<video class="founder-demo" src="${file}" poster="loop-still.png" autoplay muted loop playsinline width="${width}" height="${height}" aria-label="A short demo of the product"></video>
<img class="founder-demo-still" src="loop-still.png" width="${width}" height="${height}" alt="The product" />
<style>
  .founder-demo, .founder-demo-still { max-width: 100%; height: auto; border-radius: 12px; }
  .founder-demo-still { display: none; }
  @media (prefers-reduced-motion: reduce) { .founder-demo { display: none; } .founder-demo-still { display: block; } }
</style>
`);
  console.log(`Recorded ${steps.length} steps from ${url} into ${out}/: ${file}, loop-still.png and loop.html (the snippet to embed).`);
} else console.log(`Recorded ${steps.length} steps from ${url} into ${out}/`);
