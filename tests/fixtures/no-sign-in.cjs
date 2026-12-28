// Loaded into every Node program a flow case starts (NODE_OPTIONS): Vercel's and Supabase's tools can't open a sign-in
// page, however they're started (npx, pnpm, a global install). A signed-in browser would let the case into the
// founder's real account. The attempt is recorded, and every other use of the tools works as usual.
const { appendFileSync } = require('node:fs');
const args = process.argv.slice(1);
const tool = args.join(' ').match(/(?:^|[\\/\s])(vercel|supabase)(?=[\\/@\s.]|$)/i)?.[1]?.toLowerCase();
const signsIn = args.slice(1).includes('login') || args.slice(1).includes('switch');
// Vercel's tool starts a sign-in by itself when it has no token.
const noToken = tool === 'vercel' && !process.env.VERCEL_TOKEN && !args.some((a) => /^(--version|-v|--help|-h|help)$/.test(a));
if (tool && (signsIn || noToken)) {
  if (process.env.FLOW_REFUSED_LOG) try { appendFileSync(process.env.FLOW_REFUSED_LOG, `${tool} ${args.slice(1).join(' ')}\n`); } catch { /* the refusal still holds */ }
  console.error(`${tool}: no sign-in in a flow case (a founder would sign in themselves)`);
  process.exit(1);
}
