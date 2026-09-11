#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PostToolUse glue for the Write|Edit hook in .claude/settings.json: reads the hook event JSON
// from stdin, then best-effort formats/lints the touched file and regenerates
// .seed/issues/INDEX.md when a ticket file changed. Non-blocking, same as before — see
// .seed/agents/docs/quality-gate-hooks.md. Not silent, though: a missing prettier/eslint install is an
// environment fault (the SessionStart preflight should have already caught it) and gets a
// systemMessage naming `npm run setup`, while a formatting/lint failure on the file's own
// content stays swallowed — see runBestEffortStep in lib/format-and-index.mjs.
//
// Formatting/linting call prettier/eslint's own programmatic API rather than shelling out to
// `npx prettier`/`npx eslint`: on Windows, npx resolves to a .cmd shim, and Node's
// child_process can't spawn a .cmd directly without `shell: true` — which would mean passing
// an attacker-influenceable file path through unescaped shell string concatenation.
import { readFile, realpath, writeFile } from 'node:fs/promises';
import { readStdin } from './lib/read-stdin.mjs';
import { planFormatAndIndex, runBestEffortStep } from './lib/format-and-index.mjs';
import { regenIndex } from './lib/regen-index.mjs';

const PASS = '{}\n';

function formatFile(filePath) {
  return runBestEffortStep(
    () => import('prettier'),
    async (prettier) => {
      // Resolve symlinks (e.g. macOS's /tmp -> /private/tmp, /var -> /private/var) so filePath
      // agrees with the already-resolved process.cwd() prettier uses internally to compute the
      // file's path relative to .prettierignore -- otherwise the mismatched forms never share a
      // prefix and every ignore pattern silently fails to match.
      const realFilePath = await realpath(filePath);
      const info = await prettier.getFileInfo(realFilePath, { ignorePath: '.prettierignore' });
      if (info.ignored || !info.inferredParser) return;
      const options = await prettier.resolveConfig(realFilePath);
      const source = await readFile(realFilePath, 'utf8');
      const formatted = await prettier.format(source, { ...options, filepath: realFilePath });
      if (formatted !== source) await writeFile(realFilePath, formatted);
    },
  );
}

function lintFile(filePath) {
  return runBestEffortStep(
    () => import('eslint'),
    async ({ ESLint }) => {
      const eslint = new ESLint({ fix: true });
      const results = await eslint.lintFiles([filePath]);
      await ESLint.outputFixes(results);
    },
  );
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
  const missingTools = [];

  if (plan.format) {
    const result = await formatFile(filePath);
    if (result.missingTool) missingTools.push('prettier');
  }
  if (plan.lint) {
    const result = await lintFile(filePath);
    if (result.missingTool) missingTools.push('eslint');
  }
  if (plan.regenIndex) regenIndex();

  if (missingTools.length > 0) {
    process.stdout.write(
      JSON.stringify({
        systemMessage: `${missingTools.join(' and ')} not installed — dependencies are missing. Run \`npm run setup\` before continuing.`,
      }) + '\n',
    );
    return;
  }

  process.stdout.write(PASS);
}

main();
