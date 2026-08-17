#!/usr/bin/env node
// PostToolUse glue for the Write|Edit hook in .claude/settings.json: reads the hook event JSON
// from stdin, then best-effort formats/lints the touched file and regenerates
// .seed/issues/INDEX.md when a ticket file changed. Silent and non-blocking, same as before —
// see docs/agents/quality-gate-hooks.md.
//
// Formatting/linting call prettier/eslint's own programmatic API rather than shelling out to
// `npx prettier`/`npx eslint`: on Windows, npx resolves to a .cmd shim, and Node's
// child_process can't spawn a .cmd directly without `shell: true` — which would mean passing
// an attacker-influenceable file path through unescaped shell string concatenation.
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { readStdin } from './lib/read-stdin.mjs';
import { planFormatAndIndex } from './lib/format-and-index.mjs';

const PASS = '{}\n';

async function formatFile(filePath) {
  try {
    const prettier = await import('prettier');
    const info = await prettier.getFileInfo(filePath, { ignorePath: '.prettierignore' });
    if (info.ignored || !info.inferredParser) return;
    const options = await prettier.resolveConfig(filePath);
    const source = await readFile(filePath, 'utf8');
    const formatted = await prettier.format(source, { ...options, filepath: filePath });
    if (formatted !== source) await writeFile(filePath, formatted);
  } catch {
    // Best-effort: a formatting failure here must never block the turn.
  }
}

async function lintFile(filePath) {
  try {
    const { ESLint } = await import('eslint');
    const eslint = new ESLint({ fix: true });
    const results = await eslint.lintFiles([filePath]);
    await ESLint.outputFixes(results);
  } catch {
    // Best-effort: a lint failure here must never block the turn.
  }
}

function regenIndex() {
  try {
    execFileSync('node', ['.seed/scripts/seed-index.mjs'], { stdio: 'ignore' });
  } catch {
    // Best-effort: an index-regen failure here must never block the turn.
  }
}

async function main() {
  let payload;
  try {
    payload = JSON.parse(readStdin());
  } catch {
    process.stdout.write(PASS);
    return;
  }

  const filePath = payload?.tool_input?.file_path;
  const plan = planFormatAndIndex(filePath);

  if (plan.format) await formatFile(filePath);
  if (plan.lint) await lintFile(filePath);
  if (plan.regenIndex) regenIndex();

  process.stdout.write(PASS);
}

main();
