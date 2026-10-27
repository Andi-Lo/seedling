// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Reads tickets the same way for every tracker script: resolving and validating a ticket path
// (seed-start.mjs, seed-close.mjs) and reading a ticket's current Status (seed-start.mjs, the
// Stop-hook session warning).
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseFrontmatter, parseTicketPath } from './seed-tracker.mjs';

// Returns `{ error }` on failure, else the resolved ticket: absolute path, repo-relative path
// (forward-slashed — the form used in the `Ticket:` trailer and session store), parsed path
// parts, content, and frontmatter fields.
export function resolveTicket(root, ticketArg) {
  const absolute = path.resolve(ticketArg);
  const ticket = path.relative(root, absolute).split(path.sep).join('/');

  if (!existsSync(absolute)) return { error: `${ticketArg}: no such file` };

  const parts = parseTicketPath(ticket);
  if (!parts) {
    return { error: `${ticket}: not a ticket path (.seed/issues/<feature>/issues/NN-*.md)` };
  }

  const content = readFileSync(absolute, 'utf8');
  const parsed = parseFrontmatter(content);
  if (!parsed) return { error: `${ticket}: missing frontmatter block` };

  const field = (key) => parsed.fields.find((f) => f.key === key)?.value ?? '';
  return { absolute, ticket, parts, content, title: field('Title'), status: field('Status') };
}

// Returns a function reading a repo-relative ticket's current Status, or null once the file is gone.
export function ticketStatusReader(root) {
  return (ticket) => {
    const absolute = path.join(root, ticket);
    if (!existsSync(absolute)) return null;
    const parsed = parseFrontmatter(readFileSync(absolute, 'utf8'));
    return parsed?.fields.find((f) => f.key === 'Status')?.value ?? null;
  };
}
