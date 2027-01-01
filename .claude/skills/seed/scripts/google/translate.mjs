/* eslint-disable */
// Pure translation between Google Antigravity's camelCase hook payloads/responses and the
// Claude-shaped payloads/decisions `seed.mjs hook <Event>` dispatches. Nothing here touches the
// filesystem or spawns a process.

/** Forced continuations one turn may take before Antigravity settles and prints the failing step. */
export const MAX_FORCED_CONTINUES = 2;

export const GOOGLE_HOOK_EVENTS = ['SessionStart', 'PreToolUse', 'PostToolUse', 'Stop'];

function joinChunks(chunks, key) {
  return chunks.map((chunk) => chunk?.[key] ?? '').join('\n');
}

const TOOL_TRANSLATORS = {
  run_command: (args) => ({ tool_name: 'Bash', tool_input: { command: args.CommandLine ?? '' } }),
  read_file: (args) => ({ tool_name: 'Read', tool_input: { file_path: args.Path } }),
  view_file: (args) => ({ tool_name: 'Read', tool_input: { file_path: args.AbsolutePath } }),
  write_file: (args) => ({
    tool_name: 'Write',
    tool_input: { file_path: args.Path, content: args.Content ?? '' },
  }),
  write_to_file: (args) => ({
    tool_name: 'Write',
    tool_input: { file_path: args.TargetFile, content: args.CodeContent ?? '' },
  }),
  edit_file: (args) => {
    const edits = Array.isArray(args.Edits) && args.Edits.length > 0 ? args.Edits : null;
    return {
      tool_name: 'Edit',
      tool_input: {
        file_path: args.Path,
        old_string: edits ? joinChunks(edits, 'Target') : (args.Target ?? ''),
        new_string: edits ? joinChunks(edits, 'Replacement') : (args.Replacement ?? ''),
      },
    };
  },
  replace_file_content: (args) => ({
    tool_name: 'Edit',
    tool_input: {
      file_path: args.TargetFile,
      old_string: args.TargetContent ?? '',
      new_string: args.ReplacementContent ?? '',
    },
  }),
  multi_replace_file_content: (args) => {
    const chunks = Array.isArray(args.ReplacementChunks) ? args.ReplacementChunks : [];
    return {
      tool_name: 'MultiEdit',
      tool_input: {
        file_path: args.TargetFile,
        old_string: joinChunks(chunks, 'TargetContent'),
        new_string: joinChunks(chunks, 'ReplacementContent'),
      },
    };
  },
};

export const GOOGLE_TOOL_MATCHER = Object.keys(TOOL_TRANSLATORS).join('|');

function isSubagentPayload(payload) {
  return Boolean(
    payload?.rootConversationId &&
    payload?.conversationId &&
    payload.conversationId !== payload.rootConversationId,
  );
}

export function payloadCwd(payload) {
  return payload?.cwd || payload?.workspacePaths?.[0] || undefined;
}

function translateToolCall(toolCall) {
  const name = toolCall?.name ?? '';
  const args = toolCall?.args ?? {};
  const translator = Object.hasOwn(TOOL_TRANSLATORS, name) ? TOOL_TRANSLATORS[name] : null;
  return translator ? translator(args) : { tool_name: name, tool_input: args };
}

function dispatchEventFor(eventName, payload) {
  if (eventName === 'SessionStart' && isSubagentPayload(payload)) return 'SubagentStart';
  return eventName;
}

/**
 * Builds the Claude-shaped payload the dispatcher reads from an Antigravity stdin payload.
 * Leaves `session_id` unset so hooks and `run_command` CLI calls (`seed.mjs start`/`close`,
 * which receive no Antigravity session env var) resolve to the same session key (`SEED_SESSION_ID`
 * if set, otherwise `'local'`). Maps a subagent's `SessionStart` to `SubagentStart` and carries
 * `agent_id` for per-agent lesson recall.
 */
export function buildDispatcherPayload(eventName, payload = {}) {
  const dispatchEvent = dispatchEventFor(eventName, payload);
  const translated = { hook_event_name: dispatchEvent };
  const cwd = payloadCwd(payload);
  if (cwd) translated.cwd = cwd;
  if (isSubagentPayload(payload)) translated.agent_id = payload.conversationId;

  if (dispatchEvent === 'SessionStart') {
    // A new conversation starts with an empty context; `clear` rearms path-triggered lessons.
    translated.source = 'clear';
  }
  if (dispatchEvent === 'PreToolUse' || dispatchEvent === 'PostToolUse') {
    Object.assign(translated, translateToolCall(payload.toolCall));
    if (payload.toolCall?.id) translated.tool_use_id = payload.toolCall.id;
  }
  if (dispatchEvent === 'Stop') {
    translated.stop_hook_active = Boolean(
      payload.continuationActive || (payload.executionNum ?? 0) > 0,
    );
  }
  return translated;
}

/** Skips PostToolUse dispatch when the tool errored or names a tool outside `TOOL_TRANSLATORS`. */
export function shouldSkipPostToolDispatch(payload) {
  if (payload?.error) return true;
  const name = payload?.toolCall?.name;
  return Boolean(name && !Object.hasOwn(TOOL_TRANSLATORS, name));
}

/**
 * Skips the Stop quality gate for subagents, non-idle loops (`fullyIdle === false`), and any
 * non-normal `terminationReason` other than `'NO_TOOL_CALL'`.
 */
export function shouldSkipStopGate(payload) {
  if (isSubagentPayload(payload)) return true;
  if (payload?.fullyIdle === false) return true;
  if (payload?.terminationReason && payload.terminationReason !== 'NO_TOOL_CALL') return true;
  return false;
}

function dedupeParts(parts) {
  const seen = [];
  for (const part of parts) {
    if (!part) continue;
    if (!seen.includes(part)) seen.push(part);
  }
  return seen.join('\n\n');
}

/** Translates a dispatcher SessionStart/SubagentStart result into Antigravity's stdout contract. */
export function interpretSessionStart(output = {}) {
  const text = dedupeParts([output.systemMessage, output.hookSpecificOutput?.additionalContext]);
  if (!text) return {};
  return { injectSteps: [{ systemMessage: { systemMessage: text } }] };
}

/**
 * Translates a dispatcher PreToolUse result into `{ response, context? }`, where `response` fits
 * Antigravity's stdout contract and `context` is stashed for PostToolUse (PreToolUse has no
 * context field). Skips `| tail -n 150` command rewrites on Windows, where `run_command` runs PowerShell.
 */
export function interpretPreToolUse(
  output = {},
  payload = {},
  { platform = process.platform } = {},
) {
  const specific = output.hookSpecificOutput ?? {};
  if (specific.permissionDecision === 'deny') {
    return {
      response: {
        decision: 'deny',
        ...(specific.permissionDecisionReason ? { reason: specific.permissionDecisionReason } : {}),
      },
    };
  }
  const response = {};
  const updatedCommand = specific.updatedInput?.command;
  if (
    platform !== 'win32' &&
    payload?.toolCall?.name === 'run_command' &&
    updatedCommand !== undefined &&
    updatedCommand !== payload.toolCall.args?.CommandLine
  ) {
    response.decision = 'allow';
    response.overwrite = { CommandLine: updatedCommand };
  }
  const context = dedupeParts([output.systemMessage, specific.additionalContext]);
  return context ? { response, context } : { response };
}

/**
 * Translates a dispatcher PostToolUse result plus any stashed PreToolUse context into
 * Antigravity's `overwriteResult` response.
 */
export function interpretPostToolUse(output = {}, { result = '', pendingContext } = {}) {
  const extra = dedupeParts([
    pendingContext,
    output.decision === 'block' ? output.reason : undefined,
  ]);
  if (!extra) return {};
  return { overwriteResult: result ? `${result}\n\n${extra}` : extra };
}

/**
 * Translates a dispatcher Stop result into Antigravity's Stop stdout contract. Caps forced
 * continuations at `MAX_FORCED_CONTINUES` per turn so an unfixable gate cannot loop forever.
 */
export function interpretStop(output = {}, payload = {}) {
  if (output.decision !== 'block') return { response: { decision: 'allow' } };
  const continuations =
    typeof payload?.executionNum === 'number'
      ? payload.executionNum
      : payload?.continuationActive
        ? MAX_FORCED_CONTINUES
        : 0;
  const reason = dedupeParts([output.reason, output.systemMessage]);
  if (continuations < MAX_FORCED_CONTINUES) {
    return {
      response: {
        decision: 'continue',
        ...(reason ? { reason } : {}),
      },
    };
  }
  return { response: { decision: 'allow' }, cappedNotice: reason || undefined };
}
