// `pnpm facts`: which of the questions the owners have answered, and the read-back of their answers (USAGE below).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Node runs TypeScript, but looks up neither the site's "@/" paths nor paths without an extension, and wants JSON imports marked
const root = new URL('../', import.meta.url);
// what the live site is made from: main's lib/rules.ts, and its lib/facts.ts for what "Your box" offers
const LIVE = new URL('lib/live-rules.ts?main', root).href;
const LIVE_FACTS = new URL('lib/live-facts.ts?main', root).href;
const onMain = (file) => execFileSync('git', ['show', `origin/main:${file}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const live = { [LIVE]: 'lib/rules.ts', [LIVE_FACTS]: 'lib/facts.ts' };
registerHooks({
  resolve(specifier, context, next) {
    if (live[specifier]) return { url: specifier, shortCircuit: true };
    const ours = specifier.startsWith('@/') || (specifier.startsWith('.') && !context.parentURL?.includes('/node_modules/'));
    if (!ours || /\.\w+$/.test(specifier)) return next(specifier, context);
    const base = fileURLToPath(specifier.startsWith('@/') ? new URL(specifier.slice(2), root) : new URL(specifier, context.parentURL));
    const path = [base, `${base}.ts`, `${base}/index.ts`].find((file) => existsSync(file) && statSync(file).isFile());
    return next(path ? pathToFileURL(path).href : specifier, context);
  },
  load: (url, context, next) =>
    live[url]
      ? { format: 'module-typescript', source: onMain(live[url]), shortCircuit: true }
      : next(url, url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context),
});
const USAGE = `pnpm facts                        where every question stands
pnpm facts --readback             the answers as sentences, to send to the owners (--en: in English; --preview URL: the preview's
                                  shareable link, so the new pages' addresses open there)
pnpm facts --yes VERSION DATE     the owners said yes to that read-back, e.g. --yes 1a2b3c4d 2027-01-31
pnpm facts --launch               fails while something stops the launch`;
/** --en and --preview URL, each at most once, in any order */
function readbackArgs(rest) {
  const en = rest.filter((arg) => arg === '--en').length;
  const at = rest.indexOf('--preview');
  const url = at === -1 ? undefined : rest[at + 1];
  return en <= 1 && rest.length === en + (at === -1 ? 0 : 2) && (at === -1 || /^https:\/\/\S+$/.test(url ?? ''));
}
const YES = fileURLToPath(new URL('docs/client-yes.json', root));
const stop = (message) => {
  console.error(message);
  process.exit(1);
};
const args = process.argv.slice(2);
const preview = args.includes('--preview') ? args[args.indexOf('--preview') + 1]?.replace(/\/+$/, '') : undefined;
const [command = ''] = args;
const understood =
  args.length === 0 ||
  (command === '--launch' && args.length === 1) ||
  (command === '--readback' && readbackArgs(args.slice(1))) ||
  (command === '--yes' && args.length === 3);
if (!understood) stop(`Not understood: ${args.join(' ')}\n\n${USAGE}`);

const { checkFacts, LAST_BLOCKER, termsLaunchProblems } = await import('../lib/facts-check.ts');
const { allFacts, loadTermsChecked } = await import('../lib/facts-load.ts');
const { readBackText, yesProblem, yesTo } = await import('../lib/facts-readback.ts');
const { isLive, NEEDS, termsReady } = await import('../lib/fact-pages.ts');
const { termsFingerprint } = await import('../lib/terms-check.ts');
const { factPagePaths } = await import('../lib/i18n.ts');

// a launch, and the owners' yes, are only ever about the owners' own answers
const real = command === '--launch' || command === '--yes';
const sample = !real && process.env.FACTS === 'sample';
const all = allFacts(real ? {} : process.env);
const termsChecked = loadTermsChecked(real ? {} : process.env);
const states = checkFacts(all, { sample });
// the terms go live only once checked: their answers being in without it stops a launch
const termsProblems = termsLaunchProblems(all, termsChecked);
const broken = states.filter((state) => state.problems.length > 0).map((state) => state.number);
const untrue = states.filter((state) => state.words.length > 0).map((state) => state.number);

if (command === '--readback') {
  if (broken.length) stop(`Nothing to send yet. Questions with a problem: ${broken.join(', ')} (pnpm facts says what).`);
  if (sample) console.log('These are the made-up sample facts, not the owners’ answers.\n');
  const now = sample ? undefined : await import(LIVE).then(({ siteFacts }) => siteFacts, () => undefined);
  // what "Your box" offers today: left out of the list when main's facts can't be read
  const liveFacts = now && (await import(LIVE_FACTS).then(({ facts }) => facts, () => ({})));
  console.log(readBackText(all, args.includes('--en') ? 'en' : 'bg', now && { ...now, ...liveFacts }, { termsChecked, preview }));
  if (!now && !sample) console.error('\nNot shown: what changes on the site. It needs lib/rules.ts as it is on main: try git fetch origin main.');
  // apart from the message, so it isn't sent along
  if (untrue.length) console.error(`\nFor us, before launch: words to change (pnpm facts says where). Questions: ${untrue.join(', ')}`);
} else if (command === '--yes') {
  try {
    const yes = yesTo(args[1], args[2], all);
    writeFileSync(YES, `${JSON.stringify(yes, null, 2)}\n`);
    console.log(`Written: the owners said yes on ${yes.date} to version ${yes.version}.`);
  } catch (error) {
    stop(error.message);
  }
} else {
  if (sample) console.log('These are the made-up sample facts, not the owners’ answers.\n');
  for (const { number, title, blocker, retired, missing, problems, words, warnings, done } of states) {
    const mark = retired ? 'retired' : done ? 'done   ' : problems.length > 0 ? 'PROBLEM' : missing.length > 0 ? 'missing' : 'words  ';
    console.log(`${String(number).padStart(2)}  ${mark}  ${blocker ? 'blocker' : '       '}  ${title}`);
    if (retired) console.log(`      not asked any more: ${retired}`);
    if (missing.length > 0) console.log(`      to fill: ${missing.join(', ')}`);
    for (const problem of problems) console.log(`      problem: ${problem}`);
    for (const word of words) console.log(`      words: ${word}`);
    for (const warning of warnings) console.log(`      be sure: ${warning}`);
  }
  const open = states.filter((state) => state.blocker && !state.done).map((state) => state.number);
  const unsure = states.filter((state) => state.warnings.length > 0).map((state) => state.number);
  const yes = yesProblem(existsSync(YES) ? JSON.parse(readFileSync(YES, 'utf8')) : undefined, all);
  const asked = states.filter((state) => !state.retired);
  console.log(`\n${asked.filter((state) => state.done).length} of ${asked.length} done.`);
  console.log(open.length ? `Launch blockers open (of 1–${LAST_BLOCKER}): ${open.join(', ')}` : 'No launch blocker is open.');
  if (broken.length) console.log(`Questions with a problem: ${broken.join(', ')}`);
  if (untrue.length) console.log(`Questions whose answer makes words on the site untrue: ${untrue.join(', ')}`);
  if (unsure.length) console.log(`Questions to be sure of before launch: ${unsure.join(', ')}`);
  if (yes) console.log(`Before launch: ${yes}.`);
  // the pages that show the answers come on by themselves once these are in
  const pages = factPagePaths.map((path) => (isLive(path, { ...all, termsChecked }) ? `${path} shows` : `${path} waits for ${NEEDS[path].en} (${NEEDS[path].questions.join(', ')})`));
  console.log(`Pages: ${pages.join('; ')}.`);
  // what termsChecked.answers takes once someone has checked the terms with these answers
  if (termsReady(all)) console.log(`The terms' answers: ${termsFingerprint(all)} (lib/rules.ts termsChecked, answers).`);
  for (const problem of termsProblems) console.log(`Before launch: ${problem}.`);
  if (command === '--launch' && (open.length > 0 || broken.length > 0 || untrue.length > 0 || unsure.length > 0 || yes || termsProblems.length > 0)) process.exitCode = 1;
}
