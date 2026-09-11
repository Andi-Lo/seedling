// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
import { marked } from '/vendor/marked/marked.esm.js';
import {
  blockedBySegments,
  filteredIssues,
  parseFrontmatterLines,
  tabCounts,
  toggleFeatureToken,
} from './logic.js';
import { loadPersistedView, savePersistedView } from './localStorage.js';

// Loaded as classic <script> tags in index.html (Prism ships no real ESM
// build), so it's a global rather than an import — see server.mjs's
// VENDOR_FILES for what's actually served.
/* global Prism */

// Single lookup table for status → emoji. Edit here to change how a status renders.
const STATUS_EMOJI = {
  'needs-triage': '🔍',
  'needs-info': '❓',
  'ready-for-agent': '🤖',
  'ready-for-human': '🧑‍💻',
  claimed: '✋',
  wontfix: '🚫',
  done: '✅',
  resolved: '✅',
  superseded: '↪️',
};

const state = {
  tab: 'open',
  sort: 'newest',
  query: '',
  issues: [],
  expanded: new Set(),
};

const COPY_ICON =
  '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="5.5" y="5.5" width="9" height="9" rx="1.5"/><path d="M3.5 10.5h-1A1 1 0 0 1 1.5 9.5v-7A1 1 0 0 1 2.5 1.5h7a1 1 0 0 1 1 1v1"/></svg>';
const CHECK_ICON =
  '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 8.5 6 12.5 14 3.5"/></svg>';
const COPY_FEEDBACK_MS = 1500;

function createCopyButton(label, value) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy-btn';
  button.title = `Copy ${label}`;
  button.setAttribute('aria-label', `Copy ${label}`);

  const setIcon = (icon) => {
    button.innerHTML = `${icon}<span class="copy-btn-label">${label}</span>`;
  };
  setIcon(COPY_ICON);

  button.addEventListener('click', async (event) => {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
    } catch (error) {
      console.error('seed-ui: failed to copy to clipboard', error);
      return;
    }
    button.classList.add('copied');
    setIcon(CHECK_ICON);
    setTimeout(() => {
      button.classList.remove('copied');
      setIcon(COPY_ICON);
    }, COPY_FEEDBACK_MS);
  });

  return button;
}

function createCopyActions(issue) {
  const container = document.createElement('div');
  container.className = 'issue-copy-actions';
  container.appendChild(createCopyButton('path', issue.relativePath));
  container.appendChild(createCopyButton('file', issue.fileName));
  return container;
}

function persistView() {
  savePersistedView({ tab: state.tab, sort: state.sort, query: state.query });
}

function syncSearchClearButton() {
  document.getElementById('search-clear').hidden = state.query === '';
}

export function relativeTime(isoDate, now = Date.now()) {
  const diffMinutes = Math.max(0, Math.floor((now - new Date(isoDate).getTime()) / 60000));
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function issueKey(issue) {
  return `issue-${issue.feature}-${issue.number}`;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderFrontmatterHtml(raw) {
  return parseFrontmatterLines(raw)
    .map((line) => {
      if (line.type === 'fence') return `<span class="fm-fence">${escapeHtml(line.text)}</span>`;
      if (line.type === 'field') {
        return `<span class="fm-key">${escapeHtml(line.key)}</span><span class="fm-punct">:</span> <span class="fm-value">${escapeHtml(line.value)}</span>`;
      }
      return escapeHtml(line.text);
    })
    .join('\n');
}

function renderBlockedByHtml(blockedBy, feature, allIssues) {
  return blockedBySegments(blockedBy, feature, allIssues)
    .map((segment) =>
      segment.type === 'link'
        ? `<a href="#${issueKey(segment.target)}">${escapeHtml(segment.value)}</a>`
        : escapeHtml(segment.value),
    )
    .join('');
}

function renderDetail(issue, allIssues) {
  const wrapper = document.createElement('div');
  wrapper.className = 'issue-detail';

  const frontmatter = document.createElement('pre');
  frontmatter.className = 'frontmatter-block';
  frontmatter.innerHTML = `<code>${renderFrontmatterHtml(issue.frontmatter)}</code>`;
  wrapper.appendChild(frontmatter);

  const blockedBy = document.createElement('p');
  blockedBy.className = 'issue-blocked-by';
  blockedBy.innerHTML = `<strong>Blocked by:</strong> ${renderBlockedByHtml(issue.blockedBy, issue.feature, allIssues)}`;
  wrapper.appendChild(blockedBy);

  const body = document.createElement('div');
  body.className = 'markdown-body';
  body.innerHTML = issue.body ? marked.parse(issue.body) : '';
  wrapper.appendChild(body);
  Prism.highlightAllUnder(body);

  return wrapper;
}

function renderRow(issue, allIssues) {
  const emoji = STATUS_EMOJI[issue.status] ?? '•';
  const key = issueKey(issue);
  const expanded = state.expanded.has(key);

  const li = document.createElement('li');
  li.className = 'issue-row';
  li.id = key;

  const header = document.createElement('div');
  header.className = 'issue-row-header';
  header.innerHTML = `
    <span class="issue-emoji" title="${escapeHtml(issue.status)}">${emoji}</span>
    <span class="issue-title">${escapeHtml(issue.title)}</span>
    <span class="issue-feature" title="Filter to ${escapeHtml(issue.feature)}">${escapeHtml(issue.feature)}</span>
    <span class="issue-meta">#${escapeHtml(issue.number)} · opened ${relativeTime(issue.createdAt)}</span>
  `;
  header.addEventListener('click', () => {
    if (expanded) state.expanded.delete(key);
    else state.expanded.add(key);
    render();
  });
  header.querySelector('.issue-feature').addEventListener('click', (event) => {
    event.stopPropagation();
    state.query = toggleFeatureToken(state.query, issue.feature);
    document.getElementById('search-input').value = state.query;
    syncSearchClearButton();
    persistView();
    render();
  });
  header.appendChild(createCopyActions(issue));
  li.appendChild(header);

  if (expanded) li.appendChild(renderDetail(issue, allIssues));

  return li;
}

function render() {
  const list = document.getElementById('issue-list');
  list.innerHTML = '';

  const rows = filteredIssues(state);
  if (rows.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-state';
    li.textContent = 'No issues here.';
    list.appendChild(li);
  } else {
    for (const issue of rows) list.appendChild(renderRow(issue, state.issues));
  }

  const counts = tabCounts(state);
  for (const btn of document.querySelectorAll('.tab')) {
    btn.setAttribute('aria-selected', String(btn.dataset.tab === state.tab));
    const countEl = btn.querySelector('.tab-count');
    if (countEl) countEl.textContent = counts[btn.dataset.tab];
  }
}

async function loadIssues() {
  const response = await fetch('data.json');
  state.issues = await response.json();
}

function watchForChanges() {
  const source = new EventSource('/events');
  source.addEventListener('message', async () => {
    await loadIssues();
    render();
  });
}

async function init() {
  const persisted = loadPersistedView();
  state.tab = persisted.tab;
  state.sort = persisted.sort;
  state.query = persisted.query;

  await loadIssues();

  document.getElementById('search-input').value = state.query;
  syncSearchClearButton();
  document.getElementById('sort-select').value = state.sort;

  for (const btn of document.querySelectorAll('.tab')) {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      persistView();
      render();
    });
  }

  document.getElementById('search-input').addEventListener('input', (event) => {
    state.query = event.target.value;
    syncSearchClearButton();
    persistView();
    render();
  });

  document.getElementById('search-clear').addEventListener('click', () => {
    state.query = '';
    const input = document.getElementById('search-input');
    input.value = '';
    input.focus();
    syncSearchClearButton();
    persistView();
    render();
  });

  document.getElementById('sort-select').addEventListener('change', (event) => {
    state.sort = event.target.value;
    persistView();
    render();
  });

  watchForChanges();
  render();
}

if (typeof document !== 'undefined') {
  init();
}
