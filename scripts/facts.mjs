// `pnpm facts`: which of the 28 questions the owners have answered. `pnpm facts --launch` fails while a launch blocker is open.
import { existsSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Node runs TypeScript, but looks up neither the site's "@/" paths nor paths without an extension, and wants JSON imports marked
const root = new URL('../', import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    const ours = specifier.startsWith('@/') || (specifier.startsWith('.') && !context.parentURL?.includes('/node_modules/'));
    if (!ours || /\.\w+$/.test(specifier)) return next(specifier, context);
    const base = fileURLToPath(specifier.startsWith('@/') ? new URL(specifier.slice(2), root) : new URL(specifier, context.parentURL));
    const path = [base, `${base}.ts`, `${base}/index.ts`].find((file) => existsSync(file) && statSync(file).isFile());
    return next(path ? pathToFileURL(path).href : specifier, context);
  },
  load: (url, context, next) => next(url, url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context),
});
const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--launch')) {
  console.error(`Unknown: ${args.join(' ')}. It is "pnpm facts" or "pnpm facts --launch".`);
  process.exit(1);
}
const launch = args.includes('--launch');
const { allFacts, checkFacts, LAST_BLOCKER } = await import('../lib/facts-check.ts');

// a launch is only ever checked against the owners' own answers
const sample = !launch && !!process.env.FACTS;
const states = checkFacts(allFacts(launch ? {} : process.env), { sample });
if (sample) console.log('These are the made-up sample facts, not the owners’ answers.\n');
for (const { number, title, blocker, missing, problems, done } of states) {
  const mark = done ? 'done   ' : problems.length > 0 ? 'PROBLEM' : 'missing';
  console.log(`${String(number).padStart(2)}  ${mark}  ${blocker ? 'blocker' : '       '}  ${title}`);
  if (missing.length > 0) console.log(`      to fill: ${missing.join(', ')}`);
  for (const problem of problems) console.log(`      problem: ${problem}`);
}

const open = states.filter((state) => state.blocker && !state.done).map((state) => state.number);
const broken = states.filter((state) => state.problems.length > 0).map((state) => state.number);
console.log(`\n${states.filter((state) => state.done).length} of ${states.length} done.`);
console.log(open.length ? `Launch blockers open (of 1–${LAST_BLOCKER}): ${open.join(', ')}` : 'No launch blocker is open.');
if (broken.length) console.log(`Questions with a problem: ${broken.join(', ')}`);
if (launch && (open.length > 0 || broken.length > 0)) process.exitCode = 1;
