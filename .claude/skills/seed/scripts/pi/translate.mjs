/* eslint-disable */
// The Host shim's pure translation between pi's events and the Claude-shaped payloads and decisions
// `seed.mjs hook <Event>` reads and writes. Nothing here touches pi, the filesystem, or a process.

/** Forced continues one turn may take before pi settles and the failing step's output is printed. */
export const MAX_FORCED_CONTINUES = 2;

const PI_EVENTS = {
  SessionStart: 'session_start',
  PreToolUse: 'tool_call',
  PostToolUse: 'tool_result',
  Stop: 'agent_before_settle',
};

const CLAUDE_TOOL_NAMES = {
  bash: 'Bash',
  write: 'Write',
  edit: 'Edit',
  read: 'Read',
  grep: 'Grep',
  find: 'Glob',
};

const SESSION_SOURCES = {
  startup: 'startup',
  reload: 'startup',
  new: 'clear',
  resume: 'resume',
  fork: 'resume',
};

/** The pi event that stands in for a dispatcher event, or `null` when pi has none. */
export function piEventFor(eventName) {
  return PI_EVENTS[eventName] ?? null;
}

function claudeInput(piToolName, input) {
  const { path: filePath, ...rest } = input;
  if (piToolName === 'write') return { file_path: filePath, content: input.content };
  if (piToolName === 'edit') {
    const edits = input.edits ?? [];
    return {
      file_path: filePath,
      old_string: edits.map((edit) => edit.oldText).join('\n'),
      new_string: edits.map((edit) => edit.newText).join('\n'),
    };
  }
  if (piToolName === 'read')
    return filePath === undefined ? rest : { file_path: filePath, ...rest };
  return input;
}

/** The payload the dispatcher reads for `eventName`, built from what the pi handler knows. */
export function buildPayload(
  eventName,
  { sessionId, cwd, toolName, toolInput, reason, forced = 0 },
) {
  const payload = { session_id: sessionId, cwd, hook_event_name: eventName };
  if (eventName === 'SessionStart') payload.source = SESSION_SOURCES[reason] ?? 'startup';
  if (eventName === 'PreToolUse' || eventName === 'PostToolUse') {
    payload.tool_name = CLAUDE_TOOL_NAMES[toolName] ?? toolName;
    payload.tool_input = claudeInput(toolName, toolInput ?? {});
  }
  if (eventName === 'Stop') payload.stop_hook_active = forced > 0;
  return payload;
}

const defined = (entries) =>
  Object.fromEntries(Object.entries(entries).filter(([, v]) => v !== undefined));

/** A deny blocks the call; an updated Bash command patches `input`; the rest is context or a notice. */
export function interpretPreToolUse(output, piToolName) {
  const specific = output.hookSpecificOutput ?? {};
  if (specific.permissionDecision === 'deny') {
    return { block: true, reason: specific.permissionDecisionReason };
  }
  const updated = piToolName === 'bash' ? specific.updatedInput : undefined;
  return defined({
    input: updated?.command === undefined ? undefined : { command: updated.command },
    context: specific.additionalContext,
    notice: output.systemMessage,
  });
}

/** A block becomes text appended to the tool result the agent reads next. */
export function interpretPostToolUse(output) {
  return defined({ appendedText: output.decision === 'block' ? output.reason : undefined });
}

export function interpretSessionStart(output) {
  return defined({
    notice: output.systemMessage,
    context: output.hookSpecificOutput?.additionalContext,
  });
}

/** A block forces another turn until `MAX_FORCED_CONTINUES`, then the reason is printed and pi settles. */
export function interpretStop(output, forced) {
  if (output.decision === 'block') {
    return forced < MAX_FORCED_CONTINUES
      ? { forceContinue: output.reason }
      : { notice: output.reason, level: 'error' };
  }
  return output.systemMessage ? { notice: output.systemMessage, level: 'info' } : {};
}

/** `/seed …` rewritten as pi's `/skill:seed …`, or `null` for any other input. */
export function aliasInput(text) {
  return /^\/seed(\s|$)/.test(text) ? text.replace(/^\/seed/, '/skill:seed') : null;
}
