/* eslint-disable */
import { runHook as dispatchHook } from './run-hook.mjs';
import { registerSeedCommand } from './commands/discovery.mjs';
import {
  aliasInput,
  buildPayload,
  interpretPostToolUse,
  interpretPreToolUse,
  interpretSessionStart,
  interpretStop,
} from './translate.mjs';

const message = (content) => ({ customType: 'seed', content, display: true });

function notify(ctx, text, level = 'info') {
  if (!text) return;
  if (ctx.hasUI) ctx.ui.notify(text, level);
  else process.stderr.write(`${text}\n`);
}

/** Registers Pi events and the Bash session environment; hook failures contribute nothing. */
export function registerShim(pi, { createBashTool, runHook = dispatchHook }) {
  let forced = 0;
  let sessionContext;
  const callContexts = new Map();
  const safe =
    (handler) =>
    async (...args) => {
      try {
        return await handler(...args);
      } catch {
        return undefined;
      }
    };
  const hook = (name, event, ctx) => {
    const sessionId = ctx.sessionManager.getSessionId();
    const payload = buildPayload(name, {
      sessionId,
      cwd: ctx.cwd,
      toolName: event.toolName,
      toolInput: event.input,
      reason: event.reason,
      forced,
    });
    return runHook(name, payload, { ...process.env, SEED_SESSION_ID: sessionId });
  };

  pi.on(
    'session_start',
    safe(async (event, ctx) => {
      forced = 0;
      sessionContext = undefined;
      callContexts.clear();
      registerSeedCommand(pi, ctx.mode, () => {
        forced = 0;
      });
      const output = interpretSessionStart(await hook('SessionStart', event, ctx));
      sessionContext = output.context;
      notify(ctx, output.notice);
    }),
  );
  pi.on(
    'before_agent_start',
    safe(async () => {
      if (!sessionContext) return;
      const content = sessionContext;
      sessionContext = undefined;
      return { message: message(content) };
    }),
  );
  pi.on(
    'input',
    safe(async (event) => {
      if (event.source !== 'extension') forced = 0;
      const text = aliasInput(event.text);
      if (text !== null) return { action: 'transform', text };
    }),
  );
  pi.on(
    'tool_call',
    safe(async (event, ctx) => {
      const output = interpretPreToolUse(await hook('PreToolUse', event, ctx), event.toolName);
      if (output.block) return { block: true, reason: output.reason };
      if (output.input) Object.assign(event.input, output.input);
      if (output.context) callContexts.set(event.toolCallId, output.context);
      notify(ctx, output.notice);
    }),
  );
  pi.on(
    'tool_result',
    safe(async (event, ctx) => {
      const context = callContexts.get(event.toolCallId);
      callContexts.delete(event.toolCallId);
      const output = interpretPostToolUse(await hook('PostToolUse', event, ctx));
      const text = [context, output.appendedText].filter(Boolean).join('\n\n');
      if (text) return { content: [...event.content, { type: 'text', text }] };
    }),
  );
  pi.on(
    'agent_before_settle',
    safe(async (event, ctx) => {
      if (event.outcome !== 'completed') return;
      const output = interpretStop(await hook('Stop', event, ctx), forced);
      notify(ctx, output.notice, output.level);
      if (output.forceContinue) {
        forced += 1;
        return {
          continue: true,
          entries: [
            ...(event.entries ?? []),
            { type: 'custom_message', ...message(output.forceContinue) },
          ],
        };
      }
    }),
  );

  const bash = createBashTool(process.cwd(), {
    spawnHook: (context) => ({
      ...context,
      env: { ...context.env, SEED_SESSION_ID: context.env.PI_SESSION_ID },
    }),
  });
  pi.registerTool({
    ...bash,
    execute: (id, params, signal, onUpdate, ctx) => bash.execute(id, params, signal, onUpdate, ctx),
  });
}
