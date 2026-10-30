/* eslint-disable */
import { readFileSync } from 'node:fs';

/** Completes only the first argument from the router's Commands table; null leaves completion to Pi. */
export function commandCompletions(router, prefix) {
  if (/\s/.test(prefix)) return null;
  const section = router.split(/^## Commands\s*\r?$/m)[1]?.split(/^## /m)[0] ?? '';
  const items = section.split(/\r?\n/).flatMap((line) => {
    const [, name, , description] = line.split('|').map((cell) => cell.trim());
    const command = name?.match(/^`([a-z][a-z-]*)`$/)?.[1];
    return command?.startsWith(prefix) && description
      ? [{ value: command, label: command, description }]
      : [];
  });
  return items.length > 0 ? items : null;
}

/** Exposes the native TUI command; other modes retain the input alias and its awaited prompt lifecycle. */
export function registerSeedCommand(pi, mode, onInvoke) {
  if (mode !== 'tui') return;
  const router = readFileSync(new URL('../../../SKILL.md', import.meta.url), 'utf8');
  pi.registerCommand('seed', {
    description: 'Seedling workflow: /seed <command> [arguments]',
    getArgumentCompletions: (prefix) => commandCompletions(router, prefix),
    handler: async (args) => {
      onInvoke();
      pi.sendUserMessage(`/skill:seed${args ? ` ${args}` : ''}`, {
        expandPromptTemplates: true,
        deliverAs: 'followUp',
      });
    },
  });
}
