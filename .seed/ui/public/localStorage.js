// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Persists the UI's tab/sort/search-query selection across reloads. Scoped to
// exactly these three fields — not a general-purpose store.

import { SORT_MODES, TABS } from './logic.js';

const STORAGE_KEY = 'seed-ui-view';
const VALID_TABS = new Set(TABS);
const VALID_SORTS = new Set(SORT_MODES);

const DEFAULTS = { tab: 'open', sort: 'newest', query: '' };

export function loadPersistedView() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw);
    return {
      tab: VALID_TABS.has(parsed.tab) ? parsed.tab : DEFAULTS.tab,
      sort: VALID_SORTS.has(parsed.sort) ? parsed.sort : DEFAULTS.sort,
      query: typeof parsed.query === 'string' ? parsed.query : DEFAULTS.query,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePersistedView({ tab, sort, query }) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ tab, sort, query }));
  } catch {
    // Storage unavailable (private browsing, quota, etc.) — persistence is a
    // convenience, not a requirement, so fail silently.
  }
}
