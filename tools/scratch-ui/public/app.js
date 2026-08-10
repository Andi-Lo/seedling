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
  issues: [],
};

export function visibleIssues({ tab, issues }) {
  return issues.filter((issue) => (tab === 'closed' ? issue.closed : !issue.closed));
}

export function relativeTime(isoDate, now = Date.now()) {
  const diffMinutes = Math.max(0, Math.floor((now - new Date(isoDate).getTime()) / 60000));
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderRow(issue) {
  const emoji = STATUS_EMOJI[issue.status] ?? '•';
  const li = document.createElement('li');
  li.className = 'issue-row';
  li.innerHTML = `
    <span class="issue-emoji" title="${escapeHtml(issue.status)}">${emoji}</span>
    <span class="issue-title">${escapeHtml(issue.title)}</span>
    <span class="issue-feature">${escapeHtml(issue.feature)}</span>
    <span class="issue-meta">#${escapeHtml(issue.number)} · opened ${relativeTime(issue.createdAt)}</span>
  `;
  return li;
}

function render() {
  const list = document.getElementById('issue-list');
  list.innerHTML = '';

  const rows = visibleIssues(state);
  if (rows.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-state';
    li.textContent = 'No issues here.';
    list.appendChild(li);
  } else {
    for (const issue of rows) list.appendChild(renderRow(issue));
  }

  for (const btn of document.querySelectorAll('.tab')) {
    btn.setAttribute('aria-selected', String(btn.dataset.tab === state.tab));
  }
}

async function init() {
  const response = await fetch('data.json');
  state.issues = await response.json();

  for (const btn of document.querySelectorAll('.tab')) {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      render();
    });
  }

  render();
}

if (typeof document !== 'undefined') {
  init();
}
