import { unifiedDiff } from './unified-diff.mjs';

/**
 * Reads one line of a `[o]verwrite / [k]eep / [d]iff` answer, case-insensitively, accepting
 * either the letter or the full word. Returns `null` for anything else, so the prompt loop
 * below can re-ask instead of guessing.
 */
export function parseAnswer(raw) {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'o' || normalized === 'overwrite') return 'overwrite';
  if (normalized === 'k' || normalized === 'keep') return 'keep';
  if (normalized === 'd' || normalized === 'diff') return 'diff';
  return null;
}

/**
 * The prompt loop `--interactive` runs per unresolved entry (see the Resolver typedef in
 * scripts/lib/dist-apply.mjs): asks via the injected `ask(promptText) -> string | Promise
 * <string>`, and on `diff` calls `printDiff(entry)` and asks again rather than returning.
 * Kept free of any real terminal I/O so a scripted `ask` can drive it in a test — the
 * `readline`-backed `ask`/`printDiff` bin/seedling.mjs wires up are the only untested part.
 */
export async function promptResolve(entry, { ask, printDiff }) {
  let prompt = `${entry.path}: [o]verwrite / [k]eep / [d]iff? `;
  for (;;) {
    const raw = await ask(prompt);
    const choice = parseAnswer(raw);
    if (choice === 'overwrite' || choice === 'keep') return choice;
    if (choice === 'diff') {
      printDiff(entry);
      prompt = `${entry.path}: [o]verwrite / [k]eep / [d]iff? `;
      continue;
    }
    prompt = `"${raw.trim()}" wasn't o, k, or d — ${entry.path}: [o]verwrite / [k]eep / [d]iff? `;
  }
}

/** The two-way diff `d` prints: the entry's local content against the incoming content. */
export function diffText(entry) {
  return unifiedDiff(entry.localContent.toString('utf8'), entry.incomingContent.toString('utf8'), {
    oldLabel: `${entry.path} (yours)`,
    newLabel: `${entry.path} (incoming)`,
  });
}

/**
 * Builds the resolver `seedling apply --interactive` hands to `applyDist`, from an injected
 * `ask` (a question-asking function, typically `readline`'s) and `write` (typically
 * `process.stdout.write`).
 */
export function createInteractiveResolver({ ask, write }) {
  return (entry) => promptResolve(entry, { ask, printDiff: (e) => write(diffText(e)) });
}
