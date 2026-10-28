import { unifiedDiff } from './unified-diff.mjs';

/**
 * Reads one line of an `[o]verwrite / [k]eep / [r]esolved / [d]iff` answer, case-insensitively,
 * accepting either the letter or the full word. Returns `null` for anything else, so the prompt
 * loop below can re-ask instead of guessing.
 */
export function parseAnswer(raw) {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'o' || normalized === 'overwrite') return 'overwrite';
  if (normalized === 'k' || normalized === 'keep') return 'keep';
  if (normalized === 'r' || normalized === 'resolved') return 'resolved';
  if (normalized === 'd' || normalized === 'diff') return 'diff';
  return null;
}

/**
 * The prompt loop `--interactive` runs per unresolved entry (see the Resolver typedef in
 * scripts/lib/dist-apply.mjs): asks via the injected `ask(promptText) -> string | Promise
 * <string>`, and on `diff` calls `printDiff(entry)` and asks again rather than returning.
 * `resolved` is offered only for a conflict entry. Kept free of any real terminal I/O so a
 * scripted `ask` can drive it in a test.
 */
export async function promptResolve(entry, { ask, printDiff }) {
  const canMarkResolved = entry.outcome === 'conflict';
  const question = canMarkResolved
    ? `${entry.path}: [o]verwrite / [k]eep / [r]esolved / [d]iff? `
    : `${entry.path}: [o]verwrite / [k]eep / [d]iff? `;
  const accepted = canMarkResolved ? 'o, k, r, or d' : 'o, k, or d';
  let prompt = question;
  for (;;) {
    const raw = await ask(prompt);
    const choice = parseAnswer(raw);
    if (choice === 'overwrite' || choice === 'keep') return choice;
    if (choice === 'resolved' && canMarkResolved) return choice;
    if (choice === 'diff') {
      printDiff(entry);
      prompt = question;
      continue;
    }
    prompt = `"${raw.trim()}" wasn't ${accepted} — ${question}`;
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
