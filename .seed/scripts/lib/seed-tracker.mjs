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

// A Feature's lifecycle, per `spec.md`'s `State:` line — see the State/Effort/Area terms in
// CONTEXT.md. Written once at founding, never rewritten. `done` is deliberately not a member:
// it is always derived from the Feature's tickets at index time (see `computeBucket`), never
// stored.
export const VALID_STATES = ['effort', 'area'];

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

// `Blocked by` is documented as free text (see CONTEXT.md) — only the ticket-number references
// inside it are structured. A comma-separated segment counts as a reference when it *starts*
// with a number (`01`, `#01`, or `22 - Cap the length of a memory entry's content` all count);
// anything else ("design review pending") is prose the caller leaves alone. Numbers come back
// unpadded-as-written — callers compare via `Number(...)`, matching `nextIssueNumber`'s own
// padding-agnostic comparison, so "1" and "01" refer to the same Issue.
export function parseBlockedByReferences(blockedBy) {
  if (!blockedBy) return [];
  return blockedBy
    .split(',')
    .map((segment) => /^\s*#?(\d+)/.exec(segment)?.[1])
    .filter((ref) => ref !== undefined);
}

// Builds the blocker -> blocked adjacency for one Feature's Issues, resolving each
// `parseBlockedByReferences` hit against `numbers` (the Feature's actual Issue numbers) and
// silently dropping anything that doesn't resolve — a missing reference is a validation
// concern (see `validateBlockedByEdges`), not this function's to enforce, and both
// `topologicalOrder` and cycle detection need the same tolerant graph.
function buildBlockedByGraph(issues) {
  const numbers = new Set(issues.map((issue) => Number(issue.number)));
  const blockedBySet = new Map([...numbers].map((n) => [n, []])); // blocker -> [blocked...]

  for (const issue of issues) {
    const blocked = Number(issue.number);
    for (const ref of parseBlockedByReferences(issue.blockedBy)) {
      const blocker = Number(ref);
      if (blocker === blocked || !numbers.has(blocker)) continue;
      blockedBySet.get(blocker).push(blocked);
    }
  }

  return { numbers, blockedBySet };
}

// Orders one Feature's Issues blockers-first (Kahn's algorithm), numeric as the tie-break among
// Issues whose blockers are equally satisfied — the same ordering `/orchestrate` describes in
// prose as "the tracker's own dependency order" (`skills/orchestrate/SKILL.md`) and
// `seed-index.mjs` renders a Feature's Issues in. `issues` is every Issue in one Feature:
// `[{ number, blockedBy, ... }]` — any extra fields (title, status, ...) ride along on the
// returned objects unchanged. A cycle (see `findBlockedByCycle`) leaves some Issues
// permanently blocked in the graph; rather than drop them, this appends whatever's left over in
// numeric order, so the function always returns every Issue it was given — validating that no
// cycle exists is `validateBlockedByEdges`'s job, not this one's.
export function topologicalOrder(issues) {
  const byNumber = new Map(issues.map((issue) => [Number(issue.number), issue]));
  const { numbers, blockedBySet } = buildBlockedByGraph(issues);
  const indegree = new Map([...numbers].map((n) => [n, 0]));
  for (const blocked of blockedBySet.values()) {
    for (const n of blocked) indegree.set(n, indegree.get(n) + 1);
  }

  const ready = [...numbers].filter((n) => indegree.get(n) === 0).sort((a, b) => a - b);
  const ordered = [];

  while (ready.length > 0) {
    const n = ready.shift();
    ordered.push(byNumber.get(n));
    for (const next of blockedBySet.get(n)) {
      indegree.set(next, indegree.get(next) - 1);
      if (indegree.get(next) === 0) {
        const insertAt = ready.findIndex((candidate) => candidate > next);
        if (insertAt === -1) ready.push(next);
        else ready.splice(insertAt, 0, next);
      }
    }
  }

  if (ordered.length < issues.length) {
    const orderedNumbers = new Set(ordered.map((issue) => Number(issue.number)));
    const remaining = [...numbers].filter((n) => !orderedNumbers.has(n)).sort((a, b) => a - b);
    for (const n of remaining) ordered.push(byNumber.get(n));
  }

  return ordered;
}

// Depth-first search for a cycle in one Feature's Blocked-by graph, returning the cycle as an
// array of Issue numbers (e.g. `[1, 2, 3, 1]`) or null when the graph is acyclic. Walks
// blocker -> blocked edges (the same direction `buildBlockedByGraph` builds), so the reported
// cycle reads in execution order.
function findBlockedByCycle(issues) {
  const { numbers, blockedBySet } = buildBlockedByGraph(issues);
  const state = new Map([...numbers].map((n) => [n, 'unvisited']));
  const stack = [];

  function visit(n) {
    state.set(n, 'visiting');
    stack.push(n);
    for (const next of blockedBySet.get(n)) {
      if (state.get(next) === 'visiting') {
        return [...stack.slice(stack.indexOf(next)), next];
      }
      if (state.get(next) === 'unvisited') {
        const found = visit(next);
        if (found) return found;
      }
    }
    stack.pop();
    state.set(n, 'visited');
    return null;
  }

  for (const n of numbers) {
    if (state.get(n) === 'unvisited') {
      const found = visit(n);
      if (found) return found;
    }
  }
  return null;
}

// Validates the Blocked-by edges across one Feature's Issues: a `#NN`/`NN` reference to an Issue
// number that doesn't exist in this Feature, and a dependency cycle. Free-text Blocked-by values
// are left alone — see `parseBlockedByReferences`. `issues` is every Issue in one Feature:
// `[{ number, blockedBy }]`.
export function validateBlockedByEdges(issues) {
  const numbers = new Set(issues.map((issue) => Number(issue.number)));
  const errors = [];

  for (const issue of issues) {
    for (const ref of parseBlockedByReferences(issue.blockedBy)) {
      if (!numbers.has(Number(ref))) {
        errors.push(
          `ticket ${issue.number}: Blocked by references "${ref}", which doesn't exist in this feature`,
        );
      }
    }
  }

  const cycle = findBlockedByCycle(issues);
  if (cycle) {
    errors.push(`dependency cycle: ${cycle.join(' -> ')}`);
  }

  return errors;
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

// Reads a Feature's State off its `spec.md` content, tolerantly: no content (no spec.md at
// all — e.g. a wayfinder-shaped Feature with only `map.md`), no frontmatter fence, a fence with
// no `State:` line, or an unrecognized value (validation, not this reader, is what rejects that)
// all fall back to 'effort'. Only an exact `State: area` line reports 'area'.
export function readFeatureState(specContent) {
  if (specContent == null) return 'effort';
  const parsed = parseFrontmatter(specContent);
  if (!parsed) return 'effort';
  const state = parsed.fields.find((f) => f.key === 'State')?.value;
  return state === 'area' ? 'area' : 'effort';
}

// Validates a spec.md's `State:` line, same `---`-fenced shape as issue frontmatter (reusing
// parseFrontmatter — one parsing concept across the tracker). Unlike validateIssueFrontmatter,
// a spec with no fence at all, or a fence with no State: line, is not an error — see
// readFeatureState above for why. Only an explicit, invalid State value is rejected.
export function validateSpecFrontmatter(content) {
  const parsed = parseFrontmatter(content);
  if (!parsed) return [];

  const state = parsed.fields.find((f) => f.key === 'State')?.value;
  if (!state) return [];
  if (!VALID_STATES.includes(state)) {
    return [`invalid State "${state}" — must be one of: ${VALID_STATES.join(', ')}`];
  }
  return [];
}

const AC_HEADING = '## Acceptance criteria';

// Statuses where the ticket claims the work (and its acceptance criteria) is settled — the only
// ones `checkTicketAcStatus` holds to "every box must be checked". `wontfix`/`superseded` are
// terminal too, but legitimately carry unmet AC (abandoned or replaced work).
const TERMINAL_STATUSES_REQUIRING_AC = new Set(['done', 'resolved']);

function countAcCheckboxes(body) {
  const headingIndex = body.indexOf(AC_HEADING);
  if (headingIndex === -1) return null;

  const afterHeading = body.slice(headingIndex + AC_HEADING.length);
  const nextHeadingIndex = afterHeading.search(/\n##\s/);
  const section = nextHeadingIndex === -1 ? afterHeading : afterHeading.slice(0, nextHeadingIndex);

  const boxes = section.match(/- \[[ xX]\]/g) || [];
  const checked = section.match(/- \[[xX]\]/g) || [];
  return { checked: checked.length, total: boxes.length };
}

// Compares a ticket's `Status:` against its `## Acceptance criteria` checkboxes. Returns null if
// the file has no parseable frontmatter. `hasAcSection: false` covers wayfinder-shaped tickets
// (which use `## Answer` instead, per docs/agents/issue-tracker.md) — nothing to verify there.
export function checkTicketAcStatus(content) {
  const parsed = parseFrontmatter(content);
  if (!parsed) return null;

  const status = parsed.fields.find((f) => f.key === 'Status')?.value;
  const ac = countAcCheckboxes(parsed.body);
  if (ac === null) {
    return { status, hasAcSection: false, checked: 0, total: 0, problem: false };
  }

  const problem = TERMINAL_STATUSES_REQUIRING_AC.has(status) && ac.checked < ac.total;
  return { status, hasAcSection: true, checked: ac.checked, total: ac.total, problem };
}

// `state` is a Feature's State (see readFeatureState); it defaults to 'effort', the fallback
// for a Feature with no spec.md or no State: line.
//
//   - done   — >=1 ticket, state is not 'area', every ticket terminal.
//   - parked — nothing currently actionable: no tickets at all, OR every non-terminal ticket
//              is needs-triage, OR (the area case) every ticket is terminal but state is
//              'area', which keeps it out of done.
//   - open   — >=1 non-needs-triage non-terminal ticket, and zero done.
//   - wip    — >=1 non-needs-triage non-terminal ticket, and >=1 done.
//
// needs-triage tickets never make a Feature actionable on their own — an untriaged ticket
// isn't work anyone can currently pick up.
export function computeBucket(statuses, state = 'effort') {
  if (statuses.length === 0) return 'parked';

  const doneCount = statuses.filter(isResolvedStatus).length;
  const allTerminal = doneCount === statuses.length;
  if (allTerminal) return state === 'area' ? 'parked' : 'done';

  const actionableCount = statuses.filter(
    (status) => status !== 'needs-triage' && !isResolvedStatus(status),
  ).length;
  if (actionableCount === 0) return 'parked';

  return doneCount > 0 ? 'wip' : 'open';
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

// Section order: In progress (by last activity, most recent first) -> Open (alphabetical) ->
// Parked (alphabetical) -> Done (alphabetical). `entry.lastActivity` (a unix seconds timestamp,
// from git log — see `lastActivityTimestamp` in seed-git.mjs) drives only the In progress sort;
// entries missing it (e.g. a test fixture, or a Feature with no commits at all) sort last within
// that group via the `?? 0` fallback.
export function formatIndexMarkdown(entries) {
  const groups = { wip: [], open: [], parked: [], done: [] };
  for (const entry of entries) groups[entry.bucket].push(entry);

  groups.wip.sort((a, b) => (b.lastActivity ?? 0) - (a.lastActivity ?? 0));
  for (const key of ['open', 'parked', 'done']) {
    groups[key].sort((a, b) => a.name.localeCompare(b.name));
  }

  const renderIssueLine = (issue) => {
    const marker = issue.blocked ? ' (blocked)' : '';
    return `  - ${issue.number} — ${issue.title} — ${issue.status}${marker}`;
  };

  const renderEntry = (entry) => {
    const progress =
      entry.totalCount === 0 ? 'no tickets yet' : `${entry.doneCount}/${entry.totalCount} done`;
    const lines = [`- **${entry.name}** — ${progress}`];
    if (entry.bucket !== 'done' && entry.issues?.length > 0) {
      for (const issue of topologicalOrder(entry.issues)) lines.push(renderIssueLine(issue));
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
    ['wip', '## In progress'],
    ['open', '## Open'],
    ['parked', '## Parked'],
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

// Rewrites one field's line inside the frontmatter fence only — the same field further down in
// the body (tickets about the tracker itself routinely quote one) is left alone. Returns null
// when the file has no parseable frontmatter, matching `checkTicketAcStatus`. Output is always
// LF, per `.gitattributes`. Shared by `setFrontmatterStatus` and `setFrontmatterBlockedBy`.
function setFrontmatterField(content, key, value) {
  const parsed = parseFrontmatter(content);
  if (!parsed) return null;

  const block = parsed.fields
    .map((field) => (field.key === key ? `${key}: ${value}` : `${field.key}: ${field.value}`))
    .join('\n');
  return `---\n${block}\n---\n${parsed.body}`;
}

export function setFrontmatterStatus(content, status) {
  return setFrontmatterField(content, 'Status', status);
}

// Rewrites a ticket's `Blocked by:` line — the late-prerequisite move behind `--blocks` on
// `seed-new-issue.mjs`: the new ticket needs to be named on every ticket it now blocks.
export function setFrontmatterBlockedBy(content, blockedBy) {
  return setFrontmatterField(content, 'Blocked by', blockedBy);
}

// Appends a newly-created ticket number onto an existing `Blocked by:` value, replacing "none"
// rather than accumulating it as a phantom blocker. Used by `--blocks` to compute each named
// ticket's new value before rewriting it with `setFrontmatterBlockedBy`.
export function appendBlockedBy(blockedBy, newNumber) {
  return isBlockedValue(blockedBy) ? `${blockedBy}, ${newNumber}` : newNumber;
}

const COMMENTS_HEADING = '## Comments';

// Appends a Closure note (see CONTEXT.md) to the ticket's `## Comments` section, creating the
// section when it doesn't exist. Inserts at the end of that section rather than the end of the
// file, so a ticket whose `## Comments` is followed by another H2 keeps the note in the right one.
export function appendClosureNote(content, note) {
  const normalized = content.replace(/\r\n/g, '\n');
  const trimmedNote = note.trim();
  const headingIndex = normalized.indexOf(COMMENTS_HEADING);

  if (headingIndex === -1) {
    return `${normalized.replace(/\n*$/, '\n')}\n${COMMENTS_HEADING}\n\n${trimmedNote}\n`;
  }

  const afterHeading = normalized.slice(headingIndex + COMMENTS_HEADING.length);
  const nextHeadingOffset = afterHeading.search(/\n##\s/);
  const sectionEnd =
    nextHeadingOffset === -1
      ? normalized.length
      : headingIndex + COMMENTS_HEADING.length + nextHeadingOffset;

  const section = normalized.slice(0, sectionEnd).replace(/\n*$/, '\n');
  const rest = normalized.slice(sectionEnd).replace(/^\n*/, '');
  return `${section}\n${trimmedNote}\n${rest === '' ? '' : `\n${rest}`}`;
}

// The one encoding of "this path is a ticket file" for the whole `.seed/` bundle. Two different
// questions are asked of it, and keeping them one regex apart is deliberate:
//
//   - *Gating* ("should this hook look at this edit at all?") wants every file a repo actually
//     keeps under an `issues/` directory, so it stays permissive about the filename.
//   - *Parsing* ("which Feature and which number is this?") additionally needs the `NN-` prefix,
//     and answers null without one, since there is no number to report.
//
// Every ticket file ever committed to this repo matches the strict shape, and `seed-new-issue.mjs`
// (the only sanctioned creator — see `ticket-creation-guard.mjs`) can structurally only produce
// it. The gate is still the permissive one on purpose: a file the strict pattern would miss is
// exactly the file a status/AC gate should not silently skip.
//
// `.claude/hooks/lib/paths.mjs` carries its own copy of the permissive pattern rather than
// importing this — see the note there for why that duplication is deliberate.
const TICKET_PATH_PATTERN = /(?:^|\/)\.seed\/issues\/([^/]+)\/issues\/([^/]+)\.md$/;
const NUMBERED_FILENAME_PATTERN = /^(\d+)-(.+)$/;

function matchTicketPath(filePath) {
  // `tool_input.file_path` arrives with backslash separators on Windows, so normalize first.
  return TICKET_PATH_PATTERN.exec(filePath.split('\\').join('/'));
}

export function isTicketFilePath(filePath) {
  return matchTicketPath(filePath) !== null;
}

// Splits a ticket path into the three things every caller needs to name it: its Feature slug, its
// number (scoped to that Feature, not globally unique — see CONTEXT.md), and its own slug.
// Returns null for any path that isn't a numbered ticket file.
export function parseTicketPath(filePath) {
  const match = matchTicketPath(filePath);
  if (!match) return null;

  const numbered = NUMBERED_FILENAME_PATTERN.exec(match[2]);
  if (!numbered) return null;
  return { feature: match[1], number: numbered[1], slug: numbered[2] };
}
