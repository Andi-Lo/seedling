export const VALID_STATUSES = [
  'needs-triage',
  'needs-info',
  'ready-for-agent',
  'ready-for-human',
  'wontfix',
  'done',
  'resolved',
  'superseded',
  'claimed',
];

export const VALID_TICKET_TYPES = ['research', 'prototype', 'grilling', 'task'];

export function defaultStatusForType(type) {
  return type === 'research' ? 'ready-for-agent' : 'needs-triage';
}

export function formatWayfinderBody(type) {
  return `\nType: ${type}\n\n## Question\n\nTODO\n`;
}

// Statuses that mean "nothing outstanding here" for rollup purposes.
const RESOLVED_STATUSES = new Set(['done', 'wontfix', 'resolved', 'superseded']);

export function isResolvedStatus(status) {
  return RESOLVED_STATUSES.has(status);
}

export function isBlockedValue(blockedBy) {
  return Boolean(blockedBy) && blockedBy.trim().toLowerCase() !== 'none';
}

const REQUIRED_FIELD_ORDER = ['Title', 'Status', 'Blocked by'];

export function parseFrontmatter(content) {
  // Tolerate CRLF line endings — `.gitattributes` normalizes the repo to LF,
  // but a checkout can still have CRLF (e.g. before that takes effect, or
  // from a tool that writes CRLF directly), and this parser shouldn't break
  // just because of a contributor's line-ending settings.
  const normalized = content.replace(/\r\n/g, '\n');

  if (!normalized.startsWith('---\n')) return null;
  const closeIndex = normalized.indexOf('\n---', 4);
  if (closeIndex === -1) return null;

  const block = normalized.slice(4, closeIndex);
  const fenceEnd = closeIndex + 4; // index right after the closing "---"
  const body = normalized.slice(fenceEnd + 1); // drop the newline terminating the fence line

  const fields = block.split('\n').map((line) => {
    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) return { key: line.trim(), value: '' };
    return {
      key: line.slice(0, colonIndex).trim(),
      value: line.slice(colonIndex + 1).trim(),
    };
  });

  return { fields, body };
}

export function formatIssueFrontmatter({ title, status, blockedBy }) {
  return `---\nTitle: ${title}\nStatus: ${status}\nBlocked by: ${blockedBy}\n---\n`;
}

// `checkColonRule` defaults off: a repo can accumulate tickets that predate this rule (GitHub
// renders frontmatter as YAML, and ": " inside a value breaks its parser). Bulk-fixing them is a
// separate concern from validating new tickets, so the default (unflagged) run stays lenient;
// pass `checkColonRule: true` to opt in (e.g. via seed-validate-issues.mjs --strict) once a repo's
// existing tickets are clean.
export function validateIssueFrontmatter(content, { checkColonRule = false } = {}) {
  const parsed = parseFrontmatter(content);
  if (!parsed) return ['missing frontmatter block (file must start with a --- ... --- fence)'];

  const errors = [];
  const actualOrder = parsed.fields.map((f) => f.key);
  const orderMatches =
    actualOrder.length === REQUIRED_FIELD_ORDER.length &&
    actualOrder.every((key, i) => key === REQUIRED_FIELD_ORDER[i]);

  if (!orderMatches) {
    errors.push(
      `expected field order [${REQUIRED_FIELD_ORDER.join(', ')}], got [${actualOrder.join(', ')}]`,
    );
    return errors;
  }

  const byKey = Object.fromEntries(parsed.fields.map((f) => [f.key, f.value]));

  if (!byKey['Title']) errors.push('Title must not be empty');
  if (!byKey['Blocked by']) errors.push('Blocked by must not be empty (use "none" if unblocked)');
  if (checkColonRule && byKey['Title']?.includes(': ')) {
    errors.push(
      'Title must not contain ": " (colon followed by space) — GitHub renders this file\'s ' +
        'frontmatter as YAML and that breaks its parser; reword (e.g. use "-" instead of ":")',
    );
  }
  if (checkColonRule && byKey['Blocked by']?.includes(': ')) {
    errors.push(
      'Blocked by must not contain ": " (colon followed by space) — GitHub renders this ' +
        'file\'s frontmatter as YAML and that breaks its parser; reword (e.g. use "-" instead of ":")',
    );
  }
  if (!VALID_STATUSES.includes(byKey['Status'])) {
    errors.push(
      `invalid Status "${byKey['Status']}" — must be one of: ${VALID_STATUSES.join(', ')}`,
    );
  }

  return errors;
}

export function computeBucket(statuses) {
  if (statuses.length === 0) return 'open';
  const doneCount = statuses.filter(isResolvedStatus).length;
  if (doneCount === statuses.length) return 'done';
  if (doneCount === 0) return 'open';
  return 'wip';
}

export function nextIssueNumber(existingFilenames) {
  const max = existingFilenames.reduce((highest, name) => {
    const match = /^(\d+)-/.exec(name);
    if (!match) return highest;
    return Math.max(highest, Number(match[1]));
  }, 0);
  return String(max + 1).padStart(2, '0');
}

export function slugify(title) {
  return title
    .toLowerCase()
    .replace(/[`'"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function issueFilename(number, title) {
  return `${number}-${slugify(title)}.md`;
}

export function formatIndexMarkdown(entries) {
  const groups = { open: [], wip: [], done: [] };
  for (const entry of entries) groups[entry.bucket].push(entry);
  for (const group of Object.values(groups)) group.sort((a, b) => a.name.localeCompare(b.name));

  const renderIssueLine = (issue) => {
    const marker = issue.blocked ? ' (blocked)' : '';
    return `  - ${issue.number} — ${issue.title} — ${issue.status}${marker}`;
  };

  const renderEntry = (entry) => {
    const progress =
      entry.totalCount === 0 ? 'no tickets yet' : `${entry.doneCount}/${entry.totalCount} done`;
    const lines = [`- **${entry.name}** — ${progress}`];
    if (entry.bucket !== 'done' && entry.issues?.length > 0) {
      const sorted = [...entry.issues].sort((a, b) => Number(a.number) - Number(b.number));
      for (const issue of sorted) lines.push(renderIssueLine(issue));
    }
    return lines.join('\n');
  };

  const lines = [
    '# .seed/ issue tracker index',
    '',
    'Generated by `.seed/scripts/seed-index.mjs` — do not edit by hand.',
    '',
  ];

  for (const [key, heading] of [
    ['open', '## Open'],
    ['wip', '## In progress'],
    ['done', '## Done'],
  ]) {
    lines.push(heading, '');
    if (groups[key].length === 0) {
      lines.push('_none_', '');
    } else {
      for (const entry of groups[key]) lines.push(renderEntry(entry));
      lines.push('');
    }
  }

  return lines.join('\n');
}
