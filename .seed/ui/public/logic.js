// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Pure filtering/parsing logic, deliberately kept free of DOM access so the
// list-rendering code (app.js) stays a thin layer over these functions.

export function isBlocked(issue) {
  return issue.blockedBy.trim().toLowerCase() !== 'none';
}

export const TABS = ['open', 'closed', 'all'];

export function visibleIssues({ tab, issues }) {
  if (tab === 'all') return issues;
  return issues.filter((issue) => (tab === 'closed' ? issue.closed : !issue.closed));
}

const TOKEN_RE = /(status|feature|blocked):(\S+)/gi;

export function parseSearchQuery(query) {
  const tokens = { status: null, feature: null, blocked: null };
  for (const match of query.matchAll(TOKEN_RE)) {
    tokens[match[1].toLowerCase()] = match[2].toLowerCase();
  }
  const text = query.replace(TOKEN_RE, '').trim().toLowerCase();
  return { ...tokens, text: text.length > 0 ? text : null };
}

export function matchesQuery(issue, parsed) {
  if (parsed.status && !issue.status.toLowerCase().includes(parsed.status)) return false;
  if (parsed.feature && issue.feature.toLowerCase() !== parsed.feature) return false;
  if (parsed.blocked === 'yes' && !isBlocked(issue)) return false;
  if (parsed.blocked === 'no' && isBlocked(issue)) return false;
  if (parsed.text) {
    const haystack = `${issue.title} ${issue.body}`.toLowerCase();
    if (!haystack.includes(parsed.text)) return false;
  }
  return true;
}

const FEATURE_TOKEN_RE = /feature:\S+/gi;

// Toggles a "feature:<slug>" token into a search query: clears it if that
// feature is already the active filter, otherwise replaces any existing
// feature: token (or appends one) while preserving other tokens/free text.
export function toggleFeatureToken(query, slug) {
  const existing = query.match(FEATURE_TOKEN_RE) ?? [];
  const isActive = existing.some(
    (token) => token.slice('feature:'.length).toLowerCase() === slug.toLowerCase(),
  );
  const withoutFeature = query.replace(FEATURE_TOKEN_RE, ' ').replace(/\s+/g, ' ').trim();
  if (isActive) return withoutFeature;
  return withoutFeature ? `${withoutFeature} feature:${slug}` : `feature:${slug}`;
}

// Query-only filtering, independent of the active tab — shared by filteredIssues
// (the row list) and tabCounts (which needs "how many match this query" per tab,
// not just the currently-selected one).
function queryFilteredIssues({ query, issues }) {
  const parsed = parseSearchQuery(query ?? '');
  return issues.filter((issue) => matchesQuery(issue, parsed));
}

export function filteredIssues(state) {
  const queried = queryFilteredIssues(state);
  const tabbed = visibleIssues({ tab: state.tab, issues: queried });
  return sortIssues(tabbed, state.sort);
}

// Open/closed/all counts scoped to the current search query, so tab badges can
// show "how many match my search" for every tab, not just the active one.
export function tabCounts(state) {
  const queried = queryFilteredIssues(state);
  return {
    open: visibleIssues({ tab: 'open', issues: queried }).length,
    closed: visibleIssues({ tab: 'closed', issues: queried }).length,
    all: queried.length,
  };
}

const SORT_COMPARATORS = {
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  oldest: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  // Issue numbers reset per Feature, so a meaningful "by number" order groups
  // by Feature (alphabetically) first, then ascends by number within it.
  number: (a, b) =>
    a.feature.localeCompare(b.feature) || parseInt(a.number, 10) - parseInt(b.number, 10),
};

export const SORT_MODES = Object.keys(SORT_COMPARATORS);

export function sortIssues(issues, mode) {
  const comparator = SORT_COMPARATORS[mode] ?? SORT_COMPARATORS.newest;
  return [...issues].sort(comparator);
}

// Extracts bare/prefixed issue-number references from a "Blocked by" value,
// e.g. "blocked by 03" / "#03" / "03, 05" all yield ["03", "05"] with their
// positions in the original string, so callers can splice links back in.
export function extractIssueRefs(text) {
  if (!text) return [];
  const refs = [];
  const re = /\d+/g;
  let match;
  while ((match = re.exec(text))) {
    refs.push({ text: match[0], index: match.index });
  }
  return refs;
}

export function findIssueByRef(ref, feature, allIssues) {
  return (
    allIssues.find(
      (issue) => issue.feature === feature && parseInt(issue.number, 10) === parseInt(ref, 10),
    ) ?? null
  );
}

// Splits a "Blocked by" value into text/link segments, resolving each
// number reference against allIssues within the same feature. Callers just
// map segments to markup (escaping text, building anchors for links) —
// none of the index-walking/splicing happens outside this function.
export function blockedBySegments(blockedBy, feature, allIssues) {
  const value = blockedBy || 'none';
  const refs = extractIssueRefs(value);
  if (refs.length === 0) return [{ type: 'text', value }];

  const segments = [];
  let lastIndex = 0;
  for (const ref of refs) {
    if (ref.index > lastIndex) {
      segments.push({ type: 'text', value: value.slice(lastIndex, ref.index) });
    }
    const target = findIssueByRef(ref.text, feature, allIssues);
    segments.push(
      target ? { type: 'link', value: ref.text, target } : { type: 'text', value: ref.text },
    );
    lastIndex = ref.index + ref.text.length;
  }
  if (lastIndex < value.length) segments.push({ type: 'text', value: value.slice(lastIndex) });

  return segments;
}

const FRONTMATTER_FIELD_RE = /^([^:]+):\s?(.*)$/;

// Splits a raw "--- ... ---" frontmatter block into per-line segments so it
// can be rendered with the fence lines, field keys, and field values styled
// differently — without re-parsing or reformatting the block's content.
export function parseFrontmatterLines(raw) {
  return raw.split('\n').map((line) => {
    if (line.trim() === '---') return { type: 'fence', text: line };
    const match = FRONTMATTER_FIELD_RE.exec(line);
    if (!match) return { type: 'text', text: line };
    return { type: 'field', key: match[1], value: match[2] };
  });
}
