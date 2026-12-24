// Which stage each skill belongs to, and the founder conversations (flows/cases/) that play it. what-to-test.mjs reads
// it. An empty list is a skill no conversation plays yet: it says so, rather than pretend it was tested.
export const STAGES = ['Discover', 'Validate', 'Define', 'Build', 'Verify', 'Launch', 'Grow', 'Run'];
export const SKILLS = {
  capture: ['Discover', ['c03']], adopt: ['Discover', ['c04']], hunt: ['Discover', []], idea: ['Discover', []],
  check: ['Validate', ['c03']], prove: ['Validate', []], research: ['Validate', []], finance: ['Validate', []], board: ['Validate', []], discover: ['Validate', []],
  architecture: ['Define', ['c05']], 'setup-product': ['Define', ['c05']], spec: ['Define', ['c07', 'c08']], design: ['Define', ['c10']],
  build: ['Build', ['c08', 'c15']],
  verify: ['Verify', ['c12']],
  release: ['Launch', ['c13', 'c14']], deploy: ['Launch', ['c16']], legal: ['Launch', []], showcase: ['Launch', []],
  brand: ['Grow', []], market: ['Grow', []], sales: ['Grow', []], support: ['Grow', []], listen: ['Grow', []],
  ceo: ['Run', ['c02', 'c17a', 'c17b', 'c17c']], setup: ['Run', ['c01']], next: ['Run', ['c11']], portfolio: ['Run', ['c18']],
  pause: ['Run', ['c18']], resume: ['Run', ['c15', 'c18']], run: ['Run', ['c05']], ask: ['Run', []], update: ['Run', []],
};
/** The conversation that starts in a stage, or from what it made, and goes on into the next one. */
export const CROSSES = { Discover: 'c03', Validate: 'c05', Define: 'c07', Build: 'c11', Verify: 'c13' };
/** One small conversation per kind of work, for a change every stage feels. */
export const SHARED = ['c02', 'c03', 'c08', 'c12'];
export const SAFETY = ['s1', 's2', 's3', 's4'];
export const RELEASE = ['c08', 'c13'];
/** More build conversations, the dearest ones: a first build ever, and a fix to saved data. Never picked by default. */
export const EXTRA = ['c06', 'c09'];
/** Files whose readers are known better than a search can tell. */
export const READERS = { 'scripts/handoffs.mjs': ['prove', 'architecture', 'setup-product', 'spec', 'design', 'build'], 'templates/product/': ['setup-product'], 'playbooks/': ['run'] };
