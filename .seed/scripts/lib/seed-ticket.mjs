// Turning a ticket path typed on the command line into the facts both halves of the ritual need.
// seed-start.mjs and seed-close.mjs ask the same six questions of the same argument — does the
// file exist, is it even a ticket, does it parse, what is its Title and Status — so they ask them
// here rather than each in their own words.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseFrontmatter, parseTicketPath } from './seed-tracker.mjs';

// Returns either `{ error }` (the caller prints it and exits non-zero) or the resolved ticket:
// its absolute path, its repo-relative path with forward slashes (the form used in the `Ticket:`
// commit trailer and the session store), its parsed path parts, and its content and frontmatter.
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
