/* eslint-disable */
import { repoRoot } from '../tracker/git.mjs';
import { resolveSessionId } from '../tracker/session/session.mjs';
import { hooksFor } from './registry.mjs';

export const HOOK_EVENTS = ['SessionStart', 'SubagentStart', 'PreToolUse', 'PostToolUse', 'Stop'];

export function toHookEvent(name, payload, env = process.env) {
  const cwd = payload.cwd ?? env.CLAUDE_PROJECT_DIR ?? process.cwd();
  return {
    name,
    root: repoRoot(cwd) ?? cwd,
    toolName: payload.tool_name ?? '',
    toolInput: payload.tool_input ?? {},
    sessionId: resolveSessionId(env, payload.session_id),
    // Set only inside a subagent; the main agent's events carry none.
    agentId: payload.agent_id ?? null,
    toolUseId: payload.tool_use_id ?? null,
    source: payload.source ?? null,
    env,
  };
}

function joined(values, separator) {
  const present = values.filter(Boolean);
  return present.length > 0 ? present.join(separator) : undefined;
}

// A deny from any hook wins over every allow; text fields concatenate in registry order.
export function combineOutputs(eventName, outputs) {
  const present = outputs.filter(Boolean);
  const specific = present.map((output) => output.hookSpecificOutput).filter(Boolean);
  const denials = specific.filter((output) => output.permissionDecision === 'deny');
  const blocks = present.filter((output) => output.decision === 'block');

  const combined = {};
  if (blocks.length > 0) {
    combined.decision = 'block';
    combined.reason = joined(
      blocks.map((output) => output.reason),
      '\n\n',
    );
  }
  const systemMessage = joined(
    present.map((output) => output.systemMessage),
    '\n\n',
  );
  if (systemMessage) combined.systemMessage = systemMessage;

  if (specific.length > 0) {
    const hookSpecificOutput = { hookEventName: eventName };
    if (denials.length > 0) {
      hookSpecificOutput.permissionDecision = 'deny';
      hookSpecificOutput.permissionDecisionReason = joined(
        denials.map((output) => output.permissionDecisionReason),
        '\n\n',
      );
    } else {
      const decided = specific.find((output) => output.permissionDecision);
      if (decided) hookSpecificOutput.permissionDecision = decided.permissionDecision;
      const updatedInput = specific.map((output) => output.updatedInput).find(Boolean);
      if (updatedInput) hookSpecificOutput.updatedInput = updatedInput;
      const additionalContext = joined(
        specific.map((output) => output.additionalContext),
        '\n\n',
      );
      if (additionalContext) hookSpecificOutput.additionalContext = additionalContext;
    }
    if (Object.keys(hookSpecificOutput).length > 1)
      combined.hookSpecificOutput = hookSpecificOutput;
  }
  return combined;
}

// A hook that throws contributes nothing: one broken hook must never block the others.
export async function dispatch(eventName, payload, env = process.env) {
  const event = toHookEvent(eventName, payload, env);
  const outputs = [];
  for (const hook of hooksFor(event)) {
    // A deny drops every `additionalContext`, so a hook whose run records what it hands over
    // must not run once an earlier hook has denied the call.
    const denied = outputs.some(
      (output) => output?.hookSpecificOutput?.permissionDecision === 'deny',
    );
    if (hook.skipIfDenied && denied) continue;
    try {
      outputs.push(await hook.run(event));
    } catch (error) {
      process.stderr.write(`seed hook "${hook.name}" failed: ${error.message}\n`);
    }
  }
  return combineOutputs(eventName, outputs);
}
