/* eslint-disable */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readConsumerConfig } from '../gate/config.mjs';
import { CONTEXT_BUDGET, formatCatalog } from '../memory/recall/catalog.mjs';
import { liveLessons } from '../memory/digest.mjs';
import { planRecall, prune, readRecall, rearm, writeRecall } from '../memory/recall/recall.mjs';
import { MEMORY_DIR, readActiveLog, readLessons, readMemoryState } from '../memory/state.mjs';
import { buildGateDecision } from '../gate/stop/decision.mjs';
import { runGate } from '../gate/run-gate.mjs';
import { writeIndex } from '../tracker/index/index-markdown.mjs';
import {
  SESSION_STORE_PATH,
  boundTicket,
  buildSessionWarning,
  readSessionStore,
} from '../tracker/session/session.mjs';
import { ticketStatusReader } from '../tracker/ticket.mjs';
import { isTicketFilePath } from '../tracker/tracker.mjs';
import { planBashNoiseTrim } from './bash/bash-noise-trim.mjs';
import { planSeedNewIssueContext } from './bash/new-issue-context.mjs';
import { shouldRegenIndexAfterCommand } from './bash/regen-index-after-merge.mjs';
import { planCommentRatioGate } from './edits/comment-ratio.mjs';
import { planFormatAndIndex, runBestEffortStep } from './edits/format-and-index.mjs';
import { planBashFileWriteGuard } from './guards/bash/bash-file-write-guard.mjs';
import { planCommitChainGuard } from './guards/bash/commit-chain-guard.mjs';
import { planUnboundedFindGuard } from './guards/bash/unbounded-find-guard.mjs';
import { planEnvBlock } from './guards/edits/env-block.mjs';
import { planTicketCreationGuard } from './guards/edits/ticket-creation-guard.mjs';
import { installDependencies } from './session/install-dependencies.mjs';
import { dependencyOwnerRoot, planSessionStart } from './session/session-start.mjs';

const SEED_ENTRY = path.join(import.meta.dirname, '..', 'seed.mjs');
const EDIT_TOOLS = /^(Write|Edit|MultiEdit)$/;

function deny(reason) {
  return { hookSpecificOutput: { permissionDecision: 'deny', permissionDecisionReason: reason } };
}

function absoluteFilePath(event) {
  const filePath = event.toolInput.file_path;
  if (!filePath) return null;
  return path.isAbsolute(filePath) ? filePath : path.join(event.root, filePath);
}

const RECALL_TOOLS = /^(Read|Write|Edit|MultiEdit)$/;

// The repository-relative path a lesson's `paths` match against, or null for a file outside the
// repository or inside the memory log's own folder, which an agent reads to inspect lessons.
function recallPath(event) {
  const filePath = absoluteFilePath(event);
  if (!filePath) return null;
  const relative = path.relative(event.root, filePath).split(path.sep).join('/');
  if (relative === '' || relative.startsWith('../') || path.isAbsolute(relative)) return null;
  return relative.startsWith(`${MEMORY_DIR}/`) ? null : relative;
}

// The project's own copy, never one seedling brings: a consumer without Prettier or ESLint gets
// no formatting at all.
async function importFromProject(root, name) {
  const resolved = createRequire(path.join(root, 'package.json')).resolve(name);
  return import(pathToFileURL(resolved).href);
}

async function formatWithProjectPrettier(root, filePath) {
  await runBestEffortStep(
    () => importFromProject(root, 'prettier'),
    async (module) => {
      const prettier = module.default ?? module;
      const info = await prettier.getFileInfo(filePath, {
        ignorePath: path.join(root, '.prettierignore'),
      });
      if (info.ignored || !info.inferredParser) return;
      const options = await prettier.resolveConfig(filePath);
      const source = readFileSync(filePath, 'utf8');
      const formatted = await prettier.format(source, { ...options, filepath: filePath });
      if (formatted !== source) writeFileSync(filePath, formatted);
    },
  );
}

async function lintWithProjectEslint(root, filePath) {
  await runBestEffortStep(
    () => importFromProject(root, 'eslint'),
    async ({ ESLint }) => {
      const eslint = new ESLint({ cwd: root, fix: true });
      await ESLint.outputFixes(await eslint.lintFiles([filePath]));
    },
  );
}

function regenerateIndex(root) {
  try {
    writeIndex({ root });
  } catch {
    // Best effort: an unreadable tracker never fails the edit that triggered the regeneration.
  }
}

function declaresPrettier(root) {
  const manifestPath = path.join(root, 'package.json');
  if (!existsSync(manifestPath)) return false;
  try {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    return Boolean(manifest.dependencies?.prettier ?? manifest.devDependencies?.prettier);
  } catch {
    return false;
  }
}

// Dependencies are checked only in a project that declares Prettier: the probe stands in for an
// installed node_modules, and a project without Prettier has nothing for it to find.
function startSession(event) {
  const require = createRequire(path.join(event.root, 'package.json'));
  const checksDependencies = declaresPrettier(event.root);
  const nvmrc = path.join(event.root, '.nvmrc');
  return planSessionStart({
    nodeVersion: process.version,
    requiredNodeVersion: existsSync(nvmrc) ? readFileSync(nvmrc, 'utf8').trim() : null,
    repoRoot: event.root,
    probeDependency: () =>
      checksDependencies ? importFromProject(event.root, 'prettier') : Promise.resolve(),
    probeDependencyOwner: () =>
      checksDependencies ? dependencyOwnerRoot(require.resolve('prettier')) : null,
    installDependencies,
    announce: (text) => process.stderr.write(`${text}\n`),
  });
}

export const HOOKS = [
  {
    name: 'session-start check',
    events: ['SessionStart', 'SubagentStart'],
    async run(event) {
      const plan = await startSession(event);
      if (plan.ok && !plan.message) return null;
      return event.name === 'SessionStart'
        ? { systemMessage: plan.message, hookSpecificOutput: { additionalContext: plan.message } }
        : { systemMessage: plan.message };
    },
  },
  {
    // Every source, compaction included: the catalog left the context with the rest of it. A
    // subagent gets none; its brief carries what it needs.
    name: 'lesson catalog',
    events: ['SessionStart'],
    run: (event) => {
      const entries = readLessons(event.root);
      if (entries === null) return null;
      const catalog = formatCatalog(entries, { budget: CONTEXT_BUDGET });
      return catalog ? { hookSpecificOutput: { additionalContext: catalog } } : null;
    },
  },
  {
    // A compaction or a clear empties the main agent's context, so its Path triggers fire again;
    // a resumed session keeps its context.
    name: 'lesson rearm',
    events: ['SessionStart'],
    run: (event) => {
      if (event.source !== 'compact' && event.source !== 'clear') return null;
      if (readMemoryState(event.root) === 'inactive') return null;
      const store = readRecall(event.root);
      const rearmed = rearm(store, event.sessionId);
      if (rearmed !== store) writeRecall(event.root, rearmed);
      return null;
    },
  },
  {
    name: '.env edit block',
    events: ['PreToolUse'],
    tools: EDIT_TOOLS,
    run: (event) => {
      const plan = planEnvBlock(event.toolInput.file_path);
      return plan.deny ? deny(plan.reason) : null;
    },
  },
  {
    name: 'ticket-creation guard',
    events: ['PreToolUse'],
    tools: /^Write$/,
    run: (event) => {
      const filePath = absoluteFilePath(event);
      const plan = planTicketCreationGuard(filePath ?? undefined, existsSync);
      return plan.deny ? deny(plan.reason) : null;
    },
  },
  {
    // After the guards that deny an edit: a denied call never reaches the agent's context, so its
    // lesson is neither handed over nor recorded. The tool name is tested before the memory
    // state, so no other tool call touches memory.
    name: 'lesson recall',
    events: ['PreToolUse'],
    skipIfDenied: true,
    run: (event) => {
      if (!RECALL_TOOLS.test(event.toolName)) return null;
      const file = recallPath(event);
      if (!file) return null;
      const log = readActiveLog(event.root);
      if (log === null) return null;
      const store = readRecall(event.root);
      const sessions = readSessionStore(path.join(event.root, SESSION_STORE_PATH));
      const now = new Date().toISOString();
      const plan = planRecall({
        entries: liveLessons(log, { feature: null }),
        store: prune(store, now),
        file,
        session: event.sessionId,
        agent: event.agentId,
        ticket: boundTicket(sessions, event.sessionId),
        toolUseId: event.toolUseId,
        now,
      });
      if (plan.store !== store) writeRecall(event.root, plan.store);
      return plan.context ? { hookSpecificOutput: { additionalContext: plan.context } } : null;
    },
  },
  {
    name: 'unbounded-find guard',
    events: ['PreToolUse'],
    tools: /^Bash$/,
    run: (event) => {
      const plan = planUnboundedFindGuard(event.toolInput.command);
      return plan.deny ? deny(plan.reason) : null;
    },
  },
  {
    name: 'Bash file-write guard',
    events: ['PreToolUse'],
    tools: /^Bash$/,
    run: (event) => {
      if (readConsumerConfig(event.root).guards.bashFileWrite === false) return null;
      const plan = planBashFileWriteGuard(event.toolInput.command);
      return plan.deny ? deny(plan.reason) : null;
    },
  },
  {
    name: 'commit-chain guard',
    events: ['PreToolUse'],
    tools: /^Bash$/,
    run: (event) => {
      if (readConsumerConfig(event.root).guards.commitChain === false) return null;
      const plan = planCommitChainGuard(event.toolInput.command);
      return plan.deny ? deny(plan.reason) : null;
    },
  },
  {
    name: 'Bash noise trim',
    events: ['PreToolUse'],
    tools: /^Bash$/,
    run: (event) => {
      const plan = planBashNoiseTrim(event.toolInput.command);
      return plan.trim
        ? {
            hookSpecificOutput: {
              permissionDecision: 'allow',
              updatedInput: { ...event.toolInput, command: plan.updatedCommand },
            },
          }
        : null;
    },
  },
  {
    name: 'new-issue context',
    events: ['PreToolUse'],
    tools: /^Bash$/,
    run: (event) => {
      const docPath = path.join(import.meta.dirname, '..', '..', 'docs', 'issue-tracker.md');
      const docText = existsSync(docPath) ? readFileSync(docPath, 'utf8') : null;
      const plan = planSeedNewIssueContext(event.toolInput.command, docText);
      return plan.inject
        ? { hookSpecificOutput: { permissionDecision: 'allow', additionalContext: plan.context } }
        : null;
    },
  },
  {
    name: 'format hook',
    events: ['PostToolUse'],
    tools: EDIT_TOOLS,
    async run(event) {
      const filePath = absoluteFilePath(event);
      if (!filePath || !existsSync(filePath)) return null;
      const plan = planFormatAndIndex(filePath);
      if (plan.format) await formatWithProjectPrettier(event.root, filePath);
      if (plan.lint) await lintWithProjectEslint(event.root, filePath);
      if (plan.regenIndex) regenerateIndex(event.root);
      return null;
    },
  },
  {
    name: 'comment-ratio gate',
    events: ['PostToolUse'],
    tools: EDIT_TOOLS,
    run: (event) => {
      if (event.env.SEED_SKIP_COMMENT_GATE === '1') return null;
      const filePath = absoluteFilePath(event);
      if (!filePath || !existsSync(filePath)) return null;
      const relativePath = path.relative(event.root, filePath).split(path.sep).join('/');
      const config = readConsumerConfig(event.root).commentRatio;
      const plan = planCommentRatioGate(relativePath, readFileSync(filePath, 'utf8'), config);
      return plan.block
        ? {
            decision: 'block',
            reason: `${plan.reason} — shorten the comment to the why, per the code-comments method, or ask the maintainer to set SEED_SKIP_COMMENT_GATE=1.`,
          }
        : null;
    },
  },
  {
    name: 'ticket Status check',
    events: ['PostToolUse'],
    tools: EDIT_TOOLS,
    run: (event) => {
      const filePath = absoluteFilePath(event);
      if (!filePath || !existsSync(filePath) || !isTicketFilePath(filePath)) return null;
      const newContent = event.toolInput.new_string ?? event.toolInput.content ?? '';
      if (!/^Status: (done|resolved)\s*$/m.test(newContent)) return null;
      try {
        execFileSync('node', [SEED_ENTRY, 'check-ticket', filePath], {
          cwd: event.root,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        return null;
      } catch (error) {
        return { decision: 'block', reason: `${error.stdout ?? ''}${error.stderr ?? ''}`.trim() };
      }
    },
  },
  {
    name: 'INDEX.md regeneration after a merge',
    events: ['PostToolUse'],
    tools: /^Bash$/,
    run: (event) => {
      if (shouldRegenIndexAfterCommand(event.toolInput.command)) regenerateIndex(event.root);
      return null;
    },
  },
  {
    name: 'Stop gate',
    events: ['Stop'],
    run: (event) => {
      const result = runGate(event.root, { moment: 'stop' });
      if (result.ok) return null;
      const store = readSessionStore(path.join(event.root, SESSION_STORE_PATH));
      return buildGateDecision({ result, sessionId: event.sessionId, store });
    },
  },
  {
    name: 'open-ticket reminder',
    events: ['Stop'],
    run: (event) => {
      const store = readSessionStore(path.join(event.root, SESSION_STORE_PATH));
      const { message } = buildSessionWarning({
        sessionId: event.sessionId,
        store,
        statusOf: ticketStatusReader(event.root),
      });
      return message ? { systemMessage: message } : null;
    },
  },
];

export function hooksFor(event) {
  return HOOKS.filter(
    (hook) => hook.events.includes(event.name) && (!hook.tools || hook.tools.test(event.toolName)),
  );
}
