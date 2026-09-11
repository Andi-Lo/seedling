// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
import { exec } from 'node:child_process';
import { watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateData, seedDir } from './generator.mjs';
import { writeIndex } from '../scripts/lib/seed-index.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = join(__dirname, 'public');
const repoRoot = join(__dirname, '..', '..');
const nodeModules = join(repoRoot, 'node_modules');

const PORT = Number(process.env.PORT) || 3333;
const WATCH_DEBOUNCE_MS = 200;

// Explicit allowlist of third-party browser assets served without a bundler —
// each entry is a real, ready-to-import-or-<script>-tag file straight out of
// its package, not something requiring a build step.
const VENDOR_FILES = {
  '/vendor/marked/marked.esm.js': join(nodeModules, 'marked', 'lib', 'marked.esm.js'),
  '/vendor/prismjs/prism.js': join(nodeModules, 'prismjs', 'prism.js'),
  '/vendor/prismjs/prism-bash.js': join(nodeModules, 'prismjs', 'components', 'prism-bash.js'),
  '/vendor/prismjs/prism-json.js': join(nodeModules, 'prismjs', 'components', 'prism-json.js'),
  '/vendor/prismjs/prism-typescript.js': join(
    nodeModules,
    'prismjs',
    'components',
    'prism-typescript.js',
  ),
  '/vendor/prismjs/prism-python.js': join(nodeModules, 'prismjs', 'components', 'prism-python.js'),
  '/vendor/prismjs/prism-yaml.js': join(nodeModules, 'prismjs', 'components', 'prism-yaml.js'),
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

async function serveFile(res, filePath) {
  try {
    const data = await readFile(filePath);
    const contentType = MIME_TYPES[extname(filePath)] ?? 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

function openBrowser(url) {
  const command =
    process.platform === 'darwin'
      ? `open "${url}"`
      : process.platform === 'win32'
        ? `start "" "${url}"`
        : `xdg-open "${url}"`;
  exec(command, (err) => {
    if (err) console.error(`Could not open the browser automatically: ${err.message}`);
  });
}

// Connected /events (Server-Sent Events) clients, notified whenever
// .seed/issues changes so the browser can refetch data.json without a
// manual reload.
const sseClients = new Set();

function handleEvents(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.write('\n');
  sseClients.add(res);
  req.on('close', () => sseClients.delete(res));
}

function broadcastChange() {
  for (const client of sseClients) client.write('data: changed\n\n');
}

// A save can fire several fs events in quick succession (editors, git
// checkouts) — collapse a burst into a single regenerate-and-notify cycle.
//
// INDEX.md lives inside seedDir, so regenerating it here fires this same watcher again.
// writeIndex is what breaks the loop; filtering INDEX.md's own events out here was the
// rejected alternative, since fs.watch reports filenames inconsistently across platforms.
//
// writeIndex shells out to `git log` once per Feature directory (see lastActivityTimestamp in
// seed-git.mjs), synchronously — at this repo's own scale (~10 Features) that's well under a
// second per debounced fire, blocking this process but not noticeably. Re-check that cost if the
// Feature count grows an order of magnitude; nothing here batches or parallelizes the git calls.
let watchTimer = null;
function onIssuesChanged() {
  clearTimeout(watchTimer);
  watchTimer = setTimeout(() => {
    generateData();
    writeIndex({ seedDir, root: repoRoot });
    broadcastChange();
  }, WATCH_DEBOUNCE_MS);
}

// { recursive: true } needs Node 22+ to be reliable on Linux (solid on macOS/
// Windows since much earlier) — see package.json's engines.node.
function watchIssues() {
  try {
    watch(seedDir, { recursive: true }, onIssuesChanged);
  } catch (err) {
    console.error(`Could not watch ${seedDir} for changes: ${err.message}`);
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  if (pathname === '/events') {
    handleEvents(req, res);
    return;
  }

  if (pathname in VENDOR_FILES) {
    serveFile(res, VENDOR_FILES[pathname]);
    return;
  }

  const filePath = join(publicDir, pathname === '/' ? '/index.html' : pathname);
  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  serveFile(res, filePath);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `Port ${PORT} is already in use. Stop whatever's using it (maybe a previous ` +
        `seed-ui instance?) or set PORT to a free port and try again.`,
    );
    process.exit(1);
  }
  throw err;
});

generateData();
watchIssues();

server.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(`seed-ui serving at ${url}`);
  // A PORT from the environment means a harness (e.g. Claude Code's preview
  // pane) launched us and brings its own browser.
  if (!process.env.PORT) openBrowser(url);
});
