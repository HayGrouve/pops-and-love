// `pnpm check`: every check, in order, on the site as it is now. It goes on after one fails, so all of them are listed at the end.
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:net';

const port = process.env.PORT ?? '3100';
// binding the port, as connecting to one that nothing listens on can hang
const taken = await new Promise((resolve) => {
  const server = createServer();
  server.once('error', () => resolve(true));
  server.listen(Number(port), () => server.close(() => resolve(false)));
});
// the tests would use that server, which may hold an older build
if (taken) {
  console.error(`Something already uses port ${port}. Stop it, or choose another port: PORT=3170 pnpm check`);
  process.exit(1);
}

const steps = [
  // the types of the pages' addresses, which the types need
  ['Types', 'next typegen && tsc --noEmit'],
  ['Lint', 'eslint'],
  ['Logic tests', 'playwright test -c playwright.logic.config.ts'],
  ['Build', 'next build'],
  ['Browser tests', 'playwright test --project=chromium --project=phone'],
];
const failed = [];
for (const [name, command] of steps) {
  if (name === 'Browser tests' && failed.includes('Build')) {
    failed.push(`${name} (not run: there is no build)`);
    continue;
  }
  console.log(`\n== ${name}: ${command}`);
  if (spawnSync(command, { shell: true, stdio: 'inherit', env: { ...process.env, PORT: port } }).status !== 0) failed.push(name);
}
console.log(failed.length ? `\nFailed: ${failed.join(', ')}. "Tests that fail on purpose" in docs/client-answers.md says which are expected.` : '\nEverything passed.');
process.exitCode = failed.length ? 1 : 0;
