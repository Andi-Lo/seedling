#!/usr/bin/env node
/* eslint-disable */
// `seed.mjs improve <step>`: the steps of `/seed improve` that would otherwise need shell tools.
import { addWorktree, mainCheckout, releaseLock, removeWorktree, takeLock } from './run.mjs';

const USAGE = 'Usage: seed.mjs improve lock | unlock | worktree <branch> | remove <branch>';

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function main() {
  const [step, branch, ...rest] = process.argv.slice(2);
  const takesBranch = step === 'worktree' || step === 'remove';
  if (
    !['lock', 'unlock', 'worktree', 'remove'].includes(step) ||
    takesBranch !== Boolean(branch) ||
    rest.length > 0
  )
    return fail(USAGE);
  const cwd = process.cwd();
  const checkout = mainCheckout(cwd);
  if (step === 'lock') {
    const { taken, file, since } = takeLock(checkout);
    if (!taken) return fail(`The improve lock is held since ${since.toISOString()}: ${file}`);
    const replaced = since
      ? `, replacing one from ${since.toISOString()} that a dead run left`
      : '';
    console.log(`Took the improve lock${replaced}: ${file}`);
  } else if (step === 'unlock') {
    releaseLock(checkout);
    console.log('Released the improve lock.');
  } else if (step === 'worktree') {
    console.log(addWorktree(checkout, branch));
  } else {
    const { removed, target } = removeWorktree(checkout, branch, cwd);
    if (!removed)
      return fail(`Leave the worktree first: run this from ${checkout}, not ${target}.`);
    console.log(`Removed ${target} and ${branch}.`);
  }
}

try {
  main();
} catch (error) {
  fail(error.message);
}
